"use client";
/* The plan steps: Life Vision, focus and guard line, routine, 1-year goals with a price, and the week. The person
   writes and decides; the code checks (same domain rules run on the server before anything is saved). */
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import * as P from "./actions";
import { guarded } from "@/app/jornada/steps";
import { AXES, AXIS_KEYS, MICROS, microByKey, type AxisKey } from "@/domain/taxonomy";
import { IDENTITY_PREFIX, WEEKDAYS, goalViability, microLabel, sentenceCount } from "@/domain/plan";
import { capacity, fromMin, type Routine } from "@/domain/capacity";
import { selfConcordance } from "@/domain/motivation";
import { MAX_FOCUS, MAX_GUARD } from "@/domain/wheel";

function useAction() {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<{ error: string; field?: string }>();
  const router = useRouter();
  const run = (fn: () => Promise<{ error?: string; field?: string } | undefined | void>, after?: () => void) =>
    start(() =>
      guarded(
        async () => {
          const r = await fn();
          if (r && r.error) setErr({ error: r.error, ...(r.field ? { field: r.field } : {}) });
          return r ?? undefined;
        },
        (m) => setErr((e) => (e?.error === m ? e : { error: m })),
        () => { setErr(undefined); (after ?? (() => router.refresh()))(); },
      ),
    );
  return { pending, err, run };
}

function Err({ err }: { err?: { error: string } }) {
  return err ? <p className="err" role="alert">{err.error}</p> : null;
}

function Scale7({ value, onPick, label, low, high }: { value: number; onPick: (n: number) => void; label: string; low: string; high: string }) {
  return (
    <div className="stack" style={{ gap: 6 }}>
      <div className="scale7" role="group" aria-label={label}>
        {[1, 2, 3, 4, 5, 6, 7].map((n) => <button key={n} type="button" aria-pressed={value === n} onClick={() => onPick(n)}>{n}</button>)}
      </div>
      <div className="row small" style={{ justifyContent: "space-between" }}><span>{low}</span><span>{high}</span></div>
    </div>
  );
}

/* ---------------------------------------------------------------- 1. Life Vision */
export function VisionStep({ seed, quotes, identities, doneHref }: { seed: { portrait: string; values: string[]; feared: string }; quotes: string[]; identities?: Record<AxisKey, string>; doneHref?: string }) {
  const router = useRouter();
  const [portrait, setPortrait] = useState(seed.portrait);
  const [ids, setIds] = useState<Record<AxisKey, string>>(identities ?? { SAUDE: "", RELACOES: "", PESSOAL: "", PROFISSIONAL: "" });
  const [values, setValues] = useState<string[]>([seed.values[0] ?? "", seed.values[1] ?? "", seed.values[2] ?? ""]);
  const [feared, setFeared] = useState(seed.feared);
  const [recognition, setRecognition] = useState(0);
  const [plausibility, setPlausibility] = useState(0);
  const { pending, err, run } = useAction();
  const n = sentenceCount(portrait);
  const bad = (f: string) => err?.field === f || err?.field?.startsWith(f + ".");
  return (
    <>
      <h1>Sua visão, <em>com as suas palavras</em></h1>
      <p className="small">Um retrato de um dia comum daqui a 5 anos, quando as coisas deram certo porque você trabalhou por isso. Comece pelo que você já escreveu e ajuste.</p>
      {quotes.length > 0 && (
        <div className="quote">
          <span className="kicker" style={{ color: "#b06bff" }}>O que você disse nas perguntas</span>
          {quotes.map((q) => <q key={q}>{q}</q>)}
        </div>
      )}
      <label className="field">
        <span className="label">Retrato do dia comum · {n} de 2 a 8 frases</span>
        <textarea value={portrait} onChange={(e) => setPortrait(e.target.value)} maxLength={900} aria-invalid={bad("portrait")} placeholder="Acordo às 6h, treino antes do trabalho… Em primeira pessoa, no presente: lugar, hora, pessoas, o que você faz." />
      </label>
      <div className="panel stack">
        <span className="label">Quem você é em cada eixo</span>
        {AXIS_KEYS.map((a) => (
          <label key={a} className="field" style={{ ["--c" as string]: AXES[a].color }}>
            <span className="small" style={{ color: AXES[a].color }}>{IDENTITY_PREFIX[a]}…</span>
            <input type="text" maxLength={200} value={ids[a]} onChange={(e) => setIds((x) => ({ ...x, [a]: e.target.value }))} aria-invalid={bad(`identity.${a}`)} />
          </label>
        ))}
      </div>
      <div className="panel stack">
        <span className="label">Três valores-bússola</span>
        <p className="small">Valores não terminam: servem para decidir entre opções.</p>
        <div className="stack" style={{ gap: 6 }}>
          {values.map((v, i) => <input key={i} type="text" maxLength={40} value={v} aria-label={`Valor ${i + 1}`} aria-invalid={bad("values")} onChange={(e) => setValues((x) => x.map((y, k) => (k === i ? e.target.value : y)))} />)}
        </div>
      </div>
      <details className="panel">
        <summary className="label">Eu temido (opcional, só seu)</summary>
        <p className="small">Usado só nas revisões, para lembrar o que você quer evitar.</p>
        <textarea value={feared} onChange={(e) => setFeared(e.target.value)} maxLength={400} aria-label="Eu temido" />
      </details>
      <div className="panel stack">
        <span className="label">Lendo isto, o quanto você se reconhece como quem quer ser?</span>
        <Scale7 value={recognition} onPick={setRecognition} label="Reconhecimento de 1 a 7" low="nada" high="totalmente" />
        <span className="label">O quanto você acredita que é possível?</span>
        <Scale7 value={plausibility} onPick={setPlausibility} label="Plausibilidade de 1 a 7" low="nada" high="totalmente" />
        {recognition > 0 && recognition < 5 && <p className="small">Abaixo de 5: o que está estranho? Reescreva só esse trecho e avalie de novo.</p>}
      </div>
      <Err err={err} />
      <button className="btn" disabled={pending || !recognition || !plausibility} onClick={() => run(() => P.saveVision({ portrait, identities: ids, values, feared, recognition, plausibility }), doneHref ? () => router.push(doneHref) : undefined)}>
        {pending ? "Salvando…" : "Aprovar minha visão"}
      </button>
    </>
  );
}

/* ---------------------------------------------------------------- 2. focus and guard line */
export function FocusStep({ scores, suggested, important, initialFocus, initialGuard }: { scores: number[]; suggested: string[]; important: string[]; initialFocus: string[]; initialGuard: string[] }) {
  const [focus, setFocus] = useState<string[]>(initialFocus.length ? initialFocus : suggested.slice(0, 2));
  const [guard, setGuard] = useState<string[]>(initialGuard);
  const { pending, err, run } = useAction();
  const toggle = (k: string, kind: "foco" | "guarda") => {
    if (kind === "foco") {
      setGuard((g) => g.filter((x) => x !== k));
      setFocus((f) => (f.includes(k) ? f.filter((x) => x !== k) : f.length >= MAX_FOCUS ? f : [...f, k]));
    } else {
      setFocus((f) => f.filter((x) => x !== k));
      setGuard((g) => (g.includes(k) ? g.filter((x) => x !== k) : g.length >= MAX_GUARD ? g : [...g, k]));
    }
  };
  /* one mode at a time (Foco, then Guarda) and one tappable row per area: half the buttons of a two-chip row */
  const [mode, setMode] = useState<"foco" | "guarda">(initialFocus.length && !initialGuard.length ? "guarda" : "foco");
  const stateOf = (k: string) => (focus.includes(k) ? "foco" : guard.includes(k) ? "guarda" : "");
  return (
    <>
      <h1>Onde colocar <em>energia</em> e o que <em>proteger</em></h1>
      <div className="mode" role="group" aria-label="O que você está escolhendo">
        <button type="button" aria-pressed={mode === "foco"} onClick={() => setMode("foco")}>Foco {focus.length}/{MAX_FOCUS}</button>
        <button type="button" aria-pressed={mode === "guarda"} onClick={() => setMode("guarda")}>Guarda {guard.length}/{MAX_GUARD}</button>
      </div>
      <p className="small">{mode === "foco" ? "Foco: as áreas que recebem metas e atividades agora. As sugeridas juntam o que importa para você com as notas mais baixas." : "Guarda: o que você não vai sacrificar enquanto persegue o foco. Cada uma recebe ao menos uma atividade por semana."}</p>
      <div className="stack" style={{ gap: 14 }}>
        {AXIS_KEYS.map((a) => (
          <section key={a} aria-label={AXES[a].label}>
            <h2 className="period" style={{ color: AXES[a].color }}>{AXES[a].label}</h2>
            {MICROS.filter((m) => m.axis === a).map((m) => {
              const st = stateOf(m.key);
              return (
                <button key={m.key} type="button" className="pick" data-st={st} aria-pressed={st === mode} aria-label={`${mode === "foco" ? "Foco" : "Guarda"}: ${m.display}, nota ${scores[m.index]}${st ? `, marcada como ${st}` : ""}`} onClick={() => toggle(m.key, mode)}>
                  <span className="box" aria-hidden="true">{st === "foco" ? "F" : st === "guarda" ? "G" : ""}</span>
                  <span>{m.display}{suggested.includes(m.key) && mode === "foco" && !st ? <span className="hint"> · sugerida</span> : important.includes(m.key) && !st ? <span className="hint" style={{ color: "var(--muted)" }}> · importa</span> : null}</span>
                  <span className="score">{scores[m.index]}</span>
                </button>
              );
            })}
          </section>
        ))}
      </div>
      <Err err={err} />
      {mode === "foco" && !guard.length ? (
        <button className="btn" disabled={!focus.length} onClick={() => { setMode("guarda"); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Agora a guarda</button>
      ) : (
        <button className="btn" disabled={pending || !focus.length || !guard.length} onClick={() => run(() => P.saveFocusGuard(focus, guard))}>Continuar</button>
      )}
    </>
  );
}

/* ---------------------------------------------------------------- 3. routine */
export function RoutineStep({ initial }: { initial: Routine | null }) {
  const [r, setR] = useState<Routine>(initial ?? { sleepStart: "23:00", sleepEnd: "07:00", workHours: 8, workStart: "09:00", studyHours: 0, commuteHours: 1, careHours: 1, stress: "medio" });
  const { pending, err, run } = useAction();
  const set = (p: Partial<Routine>) => setR((x) => ({ ...x, ...p }));
  const cap = useMemo(() => { try { return capacity(r); } catch { return null; } }, [r]);
  const num = (k: "workHours" | "studyHours" | "commuteHours" | "careHours", label: string) => (
    <label className="field">
      <span className="label">{label}</span>
      <input type="number" inputMode="decimal" min={0} max={16} step={0.5} value={r[k]} onChange={(e) => set({ [k]: Number(e.target.value) } as Partial<Routine>)} />
    </label>
  );
  return (
    <>
      <h1>Sua rotina <em>de verdade</em></h1>
      <p className="small">O plano nunca usa mais da metade do seu tempo livre, e menos ainda quando o estresse está alto. Conte um dia útil típico.</p>
      <div className="panel grid2">
        <label className="field"><span className="label">Dorme às</span><input type="time" value={r.sleepStart} onChange={(e) => set({ sleepStart: e.target.value })} /></label>
        <label className="field"><span className="label">Acorda às</span><input type="time" value={r.sleepEnd} onChange={(e) => set({ sleepEnd: e.target.value })} /></label>
        {num("workHours", "Trabalho (h)")}
        <label className="field"><span className="label">Começa às</span><input type="time" value={r.workStart ?? ""} onChange={(e) => set({ workStart: e.target.value || undefined } as Partial<Routine>)} /></label>
        {num("studyHours", "Estudo (h)")}
        <label className="field"><span className="label">Estudo às</span><input type="time" value={r.studyStart ?? ""} onChange={(e) => set({ studyStart: e.target.value || undefined } as Partial<Routine>)} /></label>
        {num("commuteHours", "Deslocamento (h)")}
        {num("careHours", "Cuidados com casa e pessoas (h)")}
      </div>
      <div className="panel stack">
        <span className="label">Como está o seu estresse?</span>
        <div className="pair">
          {(["baixo", "medio", "alto"] as const).map((s) => <button key={s} type="button" className="chip" aria-pressed={r.stress === s} onClick={() => set({ stress: s })}>{s === "medio" ? "médio" : s}</button>)}
        </div>
      </div>
      {cap && (
        <div className="panel neo stack" aria-live="polite">
          <span className="kicker">Seu tempo</span>
          <p className="lead">Livre por dia: <b>{cap.freeH.toFixed(1)} h</b>. O plano pode usar até <b>{cap.ceilingMin} min por dia</b>; o resto fica de reserva.</p>
        </div>
      )}
      <Err err={err} />
      <button className="btn" disabled={pending} onClick={() => run(() => P.saveRoutine(r, Intl.DateTimeFormat().resolvedOptions().timeZone))}>Continuar</button>
    </>
  );
}

/* ---------------------------------------------------------------- 4. 1-year goal with a price */
type GoalInit = { title: string; definitionOfDone: string; priceText: string; pressuredAxes: string[]; priceDecision: string; motives: number[] | null; obstacle: string; ifThen: string; estimatedHours: number; deadlineWeeks: number };

const MOTIVES = [
  ["external", "Porque alguém quer ou cobra de mim"],
  ["introjected", "Porque eu me sentiria mal se não fizesse"],
  ["identified", "Porque acredito que é importante"],
  ["intrinsic", "Porque eu gosto, me interessa"],
] as const;

export function GoalStep({ microKey, position, total, routine, guardCount, existing, visionValues, doneHref }: { microKey: string; position: number; total: number; routine: Routine; guardCount: number; existing: GoalInit | null; visionValues: string[]; doneHref?: string }) {
  const router = useRouter();
  const m = microByKey(microKey)!;
  const [g, setG] = useState({
    title: existing?.title ?? "",
    definitionOfDone: existing?.definitionOfDone ?? "",
    priceText: existing?.priceText ?? "",
    pressuredAxes: existing?.pressuredAxes ?? [],
    obstacle: existing?.obstacle ?? "",
    ifThen: existing?.ifThen ?? "",
    estimatedHours: existing?.estimatedHours ?? 40,
    deadlineWeeks: existing?.deadlineWeeks ?? 24,
  });
  const [motives, setMotives] = useState({ external: existing?.motives?.[0] ?? 0, introjected: existing?.motives?.[1] ?? 0, identified: existing?.motives?.[2] ?? 0, intrinsic: existing?.motives?.[3] ?? 0 });
  const { pending, err, run } = useAction();
  const set = (p: Partial<typeof g>) => setG((x) => ({ ...x, ...p }));
  const v = goalViability(routine, total, guardCount, g);
  const motivesDone = Object.values(motives).every((x) => x > 0);
  const sc = motivesDone ? selfConcordance(motives) : null;
  const bad = (f: string) => err?.field === f;
  const submit = (priceDecision: "aceito" | "outra_rota") => run(() => P.saveGoal({ microKey, ...g, motives, priceDecision }), doneHref && priceDecision === "aceito" ? () => router.push(doneHref) : undefined);
  return (
    <>
      <span className="tag" style={{ ["--c" as string]: AXES[m.axis].color }}>Meta {position} de {total} · {m.display}</span>
      <h1>Em um ano, o que precisa <em>ser verdade</em>?</h1>
      {existing?.priceDecision === "outra_rota" && <p className="okmsg">Você pediu outra rota. Mude a meta, o prazo ou o escopo até o preço fazer sentido.</p>}
      <label className="field"><span className="label">Meta de 1 ano</span><input type="text" maxLength={120} value={g.title} onChange={(e) => set({ title: e.target.value })} aria-invalid={bad("title")} placeholder="Ex.: Correr 5 km sem parar" /></label>
      <label className="field"><span className="label">Como vou saber que cheguei</span><input type="text" maxLength={200} value={g.definitionOfDone} onChange={(e) => set({ definitionOfDone: e.target.value })} aria-invalid={bad("definitionOfDone")} /></label>
      <div className="panel stack">
        <span className="label">Por que você quer isso? (1 = nada, 7 = totalmente)</span>
        {MOTIVES.map(([k, label]) => (
          <div key={k} className="stack" style={{ gap: 4 }}>
            <span className="small">{label}</span>
            <div className="scale7" role="group" aria-label={label}>
              {[1, 2, 3, 4, 5, 6, 7].map((n) => <button key={n} type="button" aria-pressed={motives[k] === n} onClick={() => setMotives((x) => ({ ...x, [k]: n }))}>{n}</button>)}
            </div>
          </div>
        ))}
        {sc !== null && sc < 0 && <p className="small">Os motivos de fora pesam mais que os seus. De quem é essa meta? Se ela não for sua, vale trocar; se for, ligue-a a um valor seu{visionValues.length ? ` (${visionValues.join(", ")})` : ""}.</p>}
      </div>
      <div className="panel stack">
        <span className="label">O preço: o que ela vai custar nas outras áreas?</span>
        <textarea value={g.priceText} onChange={(e) => set({ priceText: e.target.value })} maxLength={300} aria-invalid={bad("priceText")} placeholder="Ex.: menos noites livres; acordar mais cedo; menos dinheiro para lazer" />
        <span className="small">Quais eixos ela pressiona?</span>
        <div className="chips">
          {AXIS_KEYS.filter((a) => a !== m.axis).map((a) => <button key={a} type="button" className="chip" aria-pressed={g.pressuredAxes.includes(a)} onClick={() => set({ pressuredAxes: g.pressuredAxes.includes(a) ? g.pressuredAxes.filter((x) => x !== a) : [...g.pressuredAxes, a] })}>{AXES[a].label}</button>)}
        </div>
      </div>
      <div className="panel stack">
        <span className="label">Obstáculo e plano se-então</span>
        <label className="field"><span className="small">O que em você pode atrapalhar?</span><input type="text" maxLength={200} value={g.obstacle} onChange={(e) => set({ obstacle: e.target.value })} aria-invalid={bad("obstacle")} /></label>
        <label className="field"><span className="small">Se isso acontecer, então eu…</span><input type="text" maxLength={240} value={g.ifThen} onChange={(e) => set({ ifThen: e.target.value })} aria-invalid={bad("ifThen")} placeholder="Se eu acordar sem vontade, então eu calço o tênis e ando 2 minutos" /></label>
      </div>
      <div className="panel grid2">
        <label className="field"><span className="label">Horas estimadas</span><input type="number" min={1} max={2000} value={g.estimatedHours} onChange={(e) => set({ estimatedHours: Number(e.target.value) })} aria-invalid={bad("estimatedHours")} /></label>
        <label className="field"><span className="label">Prazo (semanas)</span><input type="number" min={4} max={52} value={g.deadlineWeeks} onChange={(e) => set({ deadlineWeeks: Number(e.target.value) })} aria-invalid={bad("deadlineWeeks")} /></label>
      </div>
      <div className="panel neo stack" aria-live="polite">
        <span className="kicker">Checagem de realismo</span>
        <p className="lead">
          {v.reading === "confortavel" ? "Confortável: cabe com folga." : v.reading === "apertado" ? "Apertado: cabe, mas sem margem para imprevistos." : `Irreal no ritmo atual. No mesmo ritmo, levaria cerca de ${Number.isFinite(v.feasibleWeeks) ? v.feasibleWeeks : "∞"} semanas.`}
        </p>
        <p className="small">{(v.hoursPerWeek / Math.max(1, total)).toFixed(1)} h por semana para esta meta · {g.estimatedHours} h × 1,5 de folga contra a falácia do planejamento.</p>
      </div>
      <Err err={err} />
      <button className="btn" disabled={pending || !motivesDone} onClick={() => submit("aceito")}>Aceito esse preço</button>
      <button className="btn ghost" disabled={pending || !motivesDone} onClick={() => submit("outra_rota")}>Quero outra rota</button>
    </>
  );
}

/* ---------------------------------------------------------------- 5. the week */
type Act = { id: string; microKey: string; title: string; durationMin: number; period: string; days: number; anchor: string; minimumVersion: string; protectsGuard: boolean; difficulty: string };
type WeekView = { ok: boolean; leftOut: string[]; guards: { micro: string; protected: boolean }[]; days: { day: number; used: number; ceiling: number; placed: { id: string; start: number }[] }[] };
const PERIOD_LABEL: Record<string, string> = { manha: "manhã", tarde: "tarde", noite: "noite", qualquer: "qualquer hora" };

export function WeekStep({ focus, guard, goals, activities, week, ceilingMin, weeklyHours, editing }: { focus: string[]; guard: string[]; goals: { microKey: string | null; title: string; ifThen: string | null }[]; activities: Act[]; week: WeekView; ceilingMin: number; weeklyHours: number; editing: boolean }) {
  const areas = [...focus, ...guard];
  const firstUnprotected = week.guards.find((g) => !g.protected)?.micro;
  const [a, setA] = useState({ microKey: firstUnprotected ?? focus[0] ?? "", title: "", durationMin: 30, difficulty: "moderada", period: "qualquer", days: 0b0101010, anchor: "", minimumVersion: "" });
  const { pending, err, run } = useAction();
  const router = useRouter();
  const set = (p: Partial<typeof a>) => setA((x) => ({ ...x, ...p }));
  const goal = goals.find((g) => g.microKey === a.microKey);
  return (
    <>
      <h1>Sua semana, <em>no tempo que você tem</em></h1>
      <p className="small">Até {ceilingMin} min por dia ({weeklyHours.toFixed(1)} h por semana). O que não couber volta para você decidir; nada é espremido.</p>

      <div className="panel stack">
        <span className="label">Linha de guarda</span>
        {week.guards.map((g) => <div key={g.micro} className="check" data-ok={g.protected}><span>{microLabel(g.micro)}</span><b>{g.protected ? "✓ protegida" : "✕ sem atividade"}</b></div>)}
      </div>

      {activities.length > 0 && (
        <div className="stack">
          {activities.map((x) => {
            const out = week.leftOut.includes(x.id);
            return (
              <div key={x.id} className="task" data-st={out ? "skipped" : "ok"}>
                <span className="tag" style={{ ["--c" as string]: AXES[microByKey(x.microKey)!.axis].color }}>{x.protectsGuard ? "guarda" : "foco"} · {microLabel(x.microKey)}</span>
                <h3>{x.title}</h3>
                <span className="small">{x.durationMin} min · {PERIOD_LABEL[x.period]} · {WEEKDAYS.filter((_, i) => x.days & (1 << i)).join(", ")}</span>
                <span className="small">Depois de {x.anchor} · versão de 2 min: {x.minimumVersion}</span>
                {out && <p className="err">Não cabe em pelo menos um dos dias. Diminua a duração, mude o período ou tire um dia.</p>}
                <button className="linkbtn" disabled={pending} onClick={() => run(() => P.removeActivity(x.id))}>Remover</button>
              </div>
            );
          })}
        </div>
      )}

      <div className="panel stack">
        <span className="label">Nova atividade</span>
        <label className="field">
          <span className="small">Área</span>
          <select value={a.microKey} onChange={(e) => set({ microKey: e.target.value })}>
            {areas.map((k) => <option key={k} value={k}>{guard.includes(k) ? "Guarda" : "Foco"}: {microLabel(k)}</option>)}
          </select>
        </label>
        {goal && <p className="small">Serve à meta: <b>{goal.title}</b>{goal.ifThen ? ` · ${goal.ifThen}` : ""}</p>}
        <label className="field"><span className="small">O que fazer</span><input type="text" maxLength={80} value={a.title} onChange={(e) => set({ title: e.target.value })} placeholder="Ex.: Correr no parque" /></label>
        <div className="grid2">
          <label className="field"><span className="small">Duração</span>
            <select value={a.durationMin} onChange={(e) => set({ durationMin: Number(e.target.value) })}>{[15, 20, 30, 45, 60, 90].map((n) => <option key={n} value={n}>{n} min</option>)}</select>
          </label>
          <label className="field"><span className="small">Período</span>
            <select value={a.period} onChange={(e) => set({ period: e.target.value })}>{Object.entries(PERIOD_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          </label>
        </div>
        <span className="small">Dificuldade</span>
        <div className="pair">{(["leve", "moderada", "exigente"] as const).map((d) => <button key={d} type="button" className="chip" aria-pressed={a.difficulty === d} onClick={() => set({ difficulty: d })}>{d}</button>)}</div>
        <span className="small">Dias</span>
        <div className="seven" role="group" aria-label="Dias da semana">
          {WEEKDAYS.map((d, i) => <button key={d} type="button" aria-pressed={Boolean(a.days & (1 << i))} onClick={() => set({ days: a.days ^ (1 << i) })}>{d}</button>)}
        </div>
        <label className="field"><span className="small">Âncora: depois de…</span><input type="text" maxLength={80} value={a.anchor} onChange={(e) => set({ anchor: e.target.value })} placeholder="Ex.: escovar os dentes de manhã" /></label>
        <label className="field"><span className="small">Versão de 2 minutos, para os dias difíceis</span><input type="text" maxLength={80} value={a.minimumVersion} onChange={(e) => set({ minimumVersion: e.target.value })} placeholder="Ex.: calçar o tênis e sair na porta" /></label>
        <Err err={err} />
        <button className="btn ghost" disabled={pending || !a.title.trim()} onClick={() => run(() => P.addActivity(a), () => { setA((x) => ({ ...x, title: "", anchor: "", minimumVersion: "" })); router.refresh(); })}>Adicionar atividade</button>
      </div>

      {activities.length > 0 && (
        <div className="panel stack">
          <span className="label">Minutos por dia</span>
          {week.days.map((d) => (
            <div key={d.day} className="check" data-ok={d.used <= d.ceiling}>
              <span>{WEEKDAYS[d.day]} · {d.placed.map((p) => fromMin(p.start)).join(", ") || "livre"}</span>
              <b>{d.used}/{d.ceiling}</b>
            </div>
          ))}
        </div>
      )}
      <button className="btn" disabled={pending || !week.ok} onClick={() => run(P.confirmWeek, () => router.push("/hoje"))}>{editing ? "Confirmar a semana de novo" : "Confirmar minha semana"}</button>
      {!week.ok && <p className="small center">Para confirmar: cada guarda com uma atividade e tudo cabendo no tempo.</p>}
      {editing && <Link className="btn ghost" href="/hoje">Voltar sem mudar</Link>}
    </>
  );
}
