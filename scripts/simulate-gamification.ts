/* Simulates one year of the game for typical behaviours, with the app's own formulas (xpFor, levelFor, ladder),
   comparing today's rules ("atual": only daily XP) with the goal ladder ("escada": week, month, quarter and year
   rewards on top). Deterministic (seeded). Usage: npx tsx scripts/simulate-gamification.ts
   Assumptions are stated in PLAN and PERSONAS below; they are a model, not a measurement of real people. */
import { xpFor, levelFor, COMEBACK_BONUS_XP, DAILY_XP_CAP } from "../src/domain/progression";
import { closer, gameMaxHp, MINIMAL_WEEK_CREDIT, weekGoalMet, XP_GOAL_DONE, XP_MONTH_CLOSER, XP_MONTHLY_CHECK, XP_QUARTER, XP_WEEK_GOAL } from "../src/domain/ladder";

/* the plan: goal A (number: 3 → 21 km) 3 sessions/week, goal B (4 milestones) 2 sessions/week, guard 3/week,
   one daily action linked to goal A, water every day. Wheel score 5 everywhere. */
const PLAN = {
  sessions: [
    { goal: "A", days: [1, 3, 5], difficulty: "moderada" as const, guard: false },
    { goal: "B", days: [2, 4], difficulty: "moderada" as const, guard: false },
    { goal: "G", days: [0, 2, 6], difficulty: "leve" as const, guard: true },
  ],
  run: { baseline: 3, target: 21 },
};

type Week = { p: number; minimal?: boolean; sick?: boolean; monthly?: number; fake?: boolean };
type Persona = { name: string; desc: string; week: (w: number) => Week };
const PERSONAS: Persona[] = [
  { name: "Constante", desc: "faz 90% de tudo, autoavaliação mensal sempre", week: () => ({ p: 0.9, monthly: 1 }) },
  { name: "Realista", desc: "faz 70%, autoavaliação mensal em 80% dos meses", week: () => ({ p: 0.7, monthly: 0.8 }) },
  { name: "Oscilante", desc: "alterna semanas de 90% e de 30%", week: (w) => ({ p: w % 2 ? 0.3 : 0.9, monthly: 0.7 }) },
  { name: "Some e volta", desc: "90% por 6 semanas, some 4, volta com 75%", week: (w) => ({ p: w >= 6 && w < 10 ? 0 : w < 6 ? 0.9 : 0.75, monthly: 0.7 }) },
  { name: "Adoece", desc: "75%, duas semanas doente (imprevisto) no meio do ano", week: (w) => (w === 20 || w === 21 ? { p: 0, sick: true, monthly: 0.8 } : { p: 0.75, monthly: 0.8 }) },
  { name: "Só o mínimo", desc: "marca tudo, sempre a versão de 2 minutos", week: () => ({ p: 1, minimal: true, monthly: 1 }) },
  { name: "Clicador", desc: "marca 100% sem a meta andar de verdade", week: () => ({ p: 1, fake: true, monthly: 1 }) },
];

/* deterministic random */
function rng(seed: number) { return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32); }

type Out = { total: number; byRung: Record<string, number>; levels: Record<number, number>; weeksMet: number; hp: number[]; goalADone: number | null };

function simulate(pp: Persona, mode: "atual" | "escada"): Out {
  const r = rng(7);
  const byRung: Record<string, number> = { dia: 0, retomada: 0, semana: 0, mes: 0, trimestre: 0, ano: 0 };
  const levels: Record<number, number> = {};
  let total = 0, lastCheckinDay = -1, lastWeekRatio = 0, weeksMet = 0;
  let runValue = PLAN.run.baseline, lastReading: number | null = null;
  const milestones = [false, false, false, false];
  const quartersPaid = new Set<number>();
  let goalADone: number | null = null;
  const lifeWindow: boolean[][] = [];
  const hp: number[] = [];
  const add = (rung: string, n: number) => { byRung[rung]! += n; total += n; };

  for (let w = 0; w < 52; w++) {
    const wk = pp.week(w);
    const perGoal: Record<string, { planned: number; done: number }> = { A: { planned: 0, done: 0 }, B: { planned: 0, done: 0 }, G: { planned: 0, done: 0 } };
    let weekDone = 0, weekPlanned = 0;
    for (let d = 0; d < 7; d++) {
      const day = w * 7 + d;
      let earned = 0, doneToday = 0;
      const dayItems: boolean[] = [];
      const doIt = () => !wk.sick && r() < wk.p;
      /* the daily action (goal A) and water: first thing in the morning */
      const habit = doIt();
      dayItems.push(habit, doIt());
      if (habit) {
        const x = xpFor({ difficulty: "leve", wheelScore: 5, isGuard: false, weeklyConsistency: 0, doneBeforeToday: 0, earnedToday: mode === "escada" ? earned : 0, goalLinked: true }).xp;
        add("dia", x); earned += x;
      }
      for (const s of PLAN.sessions.filter((s) => s.days.includes(d))) {
        const g = perGoal[s.goal]!;
        if (!wk.sick) { g.planned++; weekPlanned++; }
        const done = doIt();
        dayItems.push(done);
        if (!done) continue;
        g.done += wk.minimal ? MINIMAL_WEEK_CREDIT : 1; weekDone++;
        const x = xpFor({ difficulty: wk.minimal ? "leve" : s.difficulty, wheelScore: 5, isGuard: s.guard, weeklyConsistency: lastWeekRatio, doneBeforeToday: doneToday, earnedToday: earned, goalLinked: true }).xp;
        add("dia", x); earned += x; doneToday++;
        if (lastCheckinDay >= 0 && doneToday === 1) { const gap = day - lastCheckinDay - 1; if (gap - Math.ceil(gap / 7) >= 2) add("retomada", COMEBACK_BONUS_XP); }
        if (doneToday === 1) lastCheckinDay = day;
      }
      if (mode === "escada" && earned > DAILY_XP_CAP) throw new Error("cap");
      lifeWindow.push(wk.sick ? [] : dayItems);
      if (lifeWindow.length > 7) lifeWindow.shift();
      const due = lifeWindow.flat(), life = due.length ? Math.round((due.filter(Boolean).length / due.length) * 100) : 100;
      hp.push(gameMaxHp(110, life));
    }
    lastWeekRatio = weekPlanned ? weekDone / weekPlanned : 0;

    /* real progress: goal A moves with the share of its sessions done (2-minute versions move it a little, a
       clicker not at all); goal B's milestone of the quarter is done when the quarter's B sessions reached 60% */
    const effort = wk.fake ? 0 : (perGoal.A!.planned ? perGoal.A!.done / perGoal.A!.planned : 0) * (wk.minimal ? 0.25 : 1);
    runValue = Math.min(PLAN.run.target + 1, runValue + ((PLAN.run.target - PLAN.run.baseline) / 46) * effort);

    if (mode === "escada") {
      /* the guard keeps its own rule (one session a week); only goals have a week goal, as in src/db/ladder-repo.ts */
      for (const k of ["A", "B"]) if (weekGoalMet(perGoal[k]!.planned, perGoal[k]!.done)) { add("semana", XP_WEEK_GOAL); weeksMet++; }
      /* month end (every ~4.33 weeks): the self-assessment */
      if (Math.floor(((w + 1) * 12) / 52) > Math.floor((w * 12) / 52) && r() < (wk.monthly ?? 0)) {
        add("mes", XP_MONTHLY_CHECK);
        if (closer(lastReading, Math.round(runValue * 10) / 10, PLAN.run)) add("mes", XP_MONTH_CLOSER);
        lastReading = Math.round(runValue * 10) / 10;
        const q = Math.floor((w * 4) / 52);
        for (let i = 0; i <= q; i++) {
          const point = PLAN.run.baseline + ((PLAN.run.target - PLAN.run.baseline) * (i + 1)) / 4;
          if (lastReading >= point && !quartersPaid.has(i)) { quartersPaid.add(i); add("trimestre", XP_QUARTER); }
        }
        if (lastReading >= PLAN.run.target && goalADone === null) { goalADone = w + 1; add("ano", XP_GOAL_DONE); }
      }
      /* quarter end: goal B's milestone */
      if (Math.floor(((w + 1) * 4) / 52) > Math.floor((w * 4) / 52)) {
        const q = Math.floor((w * 4) / 52);
        if (!wk.fake && (wk.minimal ? 0.25 : 1) * wk.p >= 0.6 && !milestones[q]) { milestones[q] = true; add("trimestre", XP_QUARTER); }
        if (milestones.every(Boolean) && byRung.ano! < XP_GOAL_DONE * 2) add("ano", XP_GOAL_DONE);
      }
    } else {
      for (const k of ["A", "B"]) if (weekGoalMet(perGoal[k]!.planned, perGoal[k]!.done)) weeksMet++;
    }
    if ([4, 13, 26, 52].includes(w + 1)) levels[w + 1] = levelFor(total);
  }
  return { total, byRung, levels, weeksMet, hp, goalADone };
}

const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : "0%");
const lines: string[] = [];
lines.push("| Perfil | Regra | XP no ano | Nível 4 sem | Nível 13 sem | Nível 26 sem | Nível 52 sem | XP de progresso real (semana/mês/trimestre/ano) | Metas da semana cumpridas (2 metas × 52) | Vida no jogo (média de PV máx.) |");
lines.push("|---|---|---|---|---|---|---|---|---|---|");
for (const pp of PERSONAS) {
  for (const mode of ["atual", "escada"] as const) {
    const o = simulate(pp, mode);
    const real = o.byRung.semana! + o.byRung.mes! + o.byRung.trimestre! + o.byRung.ano!;
    const hpAvg = Math.round(o.hp.reduce((a, b) => a + b, 0) / o.hp.length);
    lines.push(`| ${mode === "atual" ? `**${pp.name}** (${pp.desc})` : ""} | ${mode} | ${o.total} | ${o.levels[4]} | ${o.levels[13]} | ${o.levels[26]} | ${o.levels[52]} | ${pct(real, o.total)} | ${o.weeksMet} de 104 | ${mode === "atual" ? "110 (fixo)" : hpAvg} |`);
  }
}
console.log(lines.join("\n"));
