/* Check-in, weekly review and goal progress (methodology: "Como o app descobre a causa", "Tom das mensagens",
   Mechanism 3 "Linha de visão"). Pure rules; the screens and the database call these. */

/* ------------------------------------------------------------------ why something was not done */
/** The seven answers to "O que mais atrapalhou?", in the methodology's words. */
export const OBSTACLES = [
  { key: "nao_sei_como", label: "Não sei como" },
  { key: "nao_consigo", label: "Não acho que consigo" },
  { key: "tempo_energia", label: "Falta de tempo ou energia" },
  { key: "deixei_depois", label: "Deixei pra depois" },
  { key: "esqueci", label: "Esqueci" },
  { key: "nao_importante", label: "Não é mais importante" },
  { key: "vida_pesada", label: "A vida está pesada" },
  /* owner, 2026-12-07: illness and the unforeseen are never billed nor carried to Saturday */
  { key: "imprevisto", label: "Doença ou imprevisto" },
] as const;
export type Obstacle = (typeof OBSTACLES)[number]["key"];
export const isObstacle = (v: unknown): v is Obstacle => OBSTACLES.some((o) => o.key === v);

/** The eight causes and what the app does about each (methodology table, in plain words for the person). */
export const CAUSES: Record<number, { name: string; hypothesis: string; action: string }> = {
  1: { name: "Não quer agora", hypothesis: "Parece que isso é curiosidade, não decisão, e tudo bem.", action: "Deixe esta meta em modo explorador: sem cobrança até você decidir. O herói descansa na base sem perder nada." },
  2: { name: "A meta não é sua", hypothesis: "Parece que esta meta veio mais de fora do que de você.", action: "Pergunte-se de quem é esta meta. Reescreva com as suas palavras, troque por outra ou mantenha sabendo o preço." },
  3: { name: "Não acredita que consegue", hypothesis: "Parece que a dúvida em conseguir está pesando mais que o tempo.", action: "Encolha o passo até ficar fácil e junte vitórias pequenas e visíveis. A versão de 2 minutos conta." },
  4: { name: "Não sabe como", hypothesis: "Parece que falta saber como fazer.", action: "Troque a próxima atividade por aprender: um vídeo, uma aula, uma conversa com quem já faz." },
  5: { name: "Sem condições", hypothesis: "Parece que faltam tempo ou energia, não vontade.", action: "Reduza a carga ou mude o horário. Use a versão de 2 minutos nos dias cheios." },
  6: { name: "Adia", hypothesis: "Parece que a tarefa é desagradável e a recompensa está longe.", action: "Use o seu plano se-então e junte algo bom à tarefa (\"só ouço meu podcast caminhando\")." },
  7: { name: "Esquece", hypothesis: "Parece que falta um gatilho.", action: "Ancore a atividade em algo que você já faz todo dia, no mesmo lugar e horário." },
  8: { name: "Sobrecarregado", hypothesis: "Parece que a vida está pesada agora.", action: "Reduza tudo ao mínimo e proteja só a sua linha de guarda. Se estiver difícil demais, procure ajuda: CVV 188." },
};

/** Three short questions → a visible, correctable hypothesis (code decides, the person confirms or corrects). */
export function diagnose(a: { want: number; ifEasy: boolean; obstacle: Obstacle; selfConcordance?: number | null }): number {
  if (a.obstacle === "vida_pesada") return 8;
  if (a.obstacle === "imprevisto") return 5;
  const ownership = a.selfConcordance != null && a.selfConcordance < 0;
  if (a.want <= 4 || !a.ifEasy || a.obstacle === "nao_importante") return ownership || a.obstacle === "nao_importante" ? 2 : 1;
  switch (a.obstacle) {
    case "nao_sei_como": return 4;
    case "nao_consigo": return 3;
    case "tempo_energia": return 5;
    case "deixei_depois": return 6;
    case "esqueci": return 7;
  }
  return 5;
}

/** A goal needs the conversation when fewer than 40% of its planned sessions were done this week (methodology). */
export const STALL_THRESHOLD = 0.4;
export function stalled(planned: number, done: number): boolean {
  return planned > 0 && done / planned < STALL_THRESHOLD;
}

/* ------------------------------------------------------------------ progress toward a goal */
/** Minutes credited by one done session: the full duration, or 2 minutes for the 2-minute version. */
export function creditedMinutes(durationMin: number, version: string | null): number {
  return version === "minima" ? 2 : durationMin;
}

/** Progress that changes framing at the halfway point: what was done first, what is left after (Koo & Fishbach). */
export function goalProgress(doneMinutes: number, estimatedHours: number | null) {
  const target = Math.max(1, (estimatedHours ?? 0) * 60);
  const ratio = Math.min(1, doneMinutes / target);
  const pct = Math.floor(ratio * 100);
  const leftH = Math.max(0, Math.ceil((target - doneMinutes) / 60));
  const label = ratio >= 1 ? "Meta de horas cumprida" : ratio < 0.5 ? `${pct}% concluído` : `Faltam ${leftH} h`;
  return { ratio, pct, leftH, doneH: Math.round((doneMinutes / 60) * 10) / 10, label };
}

/** Deadline as a local date string, from the goal's creation and its weeks. */
export function deadline(createdAt: Date, weeks: number | null): Date | null {
  return weeks ? new Date(createdAt.getTime() + weeks * 7 * 86_400_000) : null;
}

/* ------------------------------------------------------------------ the week */
/** Local date (YYYY-MM-DD) of the Sunday that starts the week of `date`. */
export function weekStart(date: string): string {
  const d = new Date(date + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() - d.getUTCDay());
  return d.toISOString().slice(0, 10);
}

/** Messages that name the fact, never judge the person (methodology: "Tom das mensagens"). */
export function weekMessage(planned: number, done: number): string {
  if (!planned) return "Nada planejado nesta semana. Descanso também faz parte.";
  const r = done / planned;
  if (r >= 1) return "Semana completa. Você fez tudo o que planejou.";
  if (r >= 0.7) return "Semana firme: você fez a maior parte do que planejou.";
  if (r >= STALL_THRESHOLD) return "Metade do caminho. Vale olhar o que travou o resto.";
  return "Algo travou nesta semana. Quer entender o que atrapalhou? São 3 perguntas.";
}

/** Check-in can register today and yesterday ("esqueci de marcar ontem"), never further back or ahead. */
export function canCheckIn(instanceDate: string, today: string): boolean {
  const y = new Date(today + "T12:00:00Z");
  y.setUTCDate(y.getUTCDate() - 1);
  return instanceDate === today || instanceDate === y.toISOString().slice(0, 10);
}

/* ------------------------------------------------------------------ compensation for a missed day */
/** The person chooses water or steps. Each activity left undone becomes compensation the next day, capped for
    safety (too much water in a day is harmful; +1 L extra is the ceiling). A day marked "a vida está pesada" has no
    compensation: the plan shrinks instead (methodology, cause 8). */
export const PENALTY = {
  agua: { per: 250, max: 1000, unit: "mL", verb: "beber", label: "Água" },
  passos: { per: 1500, max: 6000, unit: "passos", verb: "caminhar", label: "Passos" },
} as const;
export type PenaltyKind = keyof typeof PENALTY;
export const isPenaltyKind = (v: unknown): v is PenaltyKind => v === "agua" || v === "passos";

export function penaltyFor(missed: number, kind: PenaltyKind, heavyDay: boolean): number {
  if (heavyDay || missed <= 0) return 0;
  const p = PENALTY[kind];
  return Math.min(p.max, missed * p.per);
}

/** Compensation is for a slip, never for coming back. When nothing was registered for two days or more (the last
    check-in, or the plan's start, is older than the day before yesterday), yesterday is part of an absence: the
    person is welcomed back without a bill (the comeback bonus pays the return; Milkman et al. 2021). */
export function isReturn(lastActiveDay: string, yesterday: string): boolean {
  const before = new Date(yesterday + "T12:00:00Z");
  before.setUTCDate(before.getUTCDate() - 1);
  return lastActiveDay < before.toISOString().slice(0, 10);
}

export function penaltyText(kind: PenaltyKind, amount: number): string {
  if (kind === "agua") return `beber +${amount >= 1000 ? `${(amount / 1000).toFixed(amount % 1000 ? 2 : 0).replace(".", ",")} L` : `${amount} mL`} de água além do seu normal`;
  return `caminhar +${amount.toLocaleString("pt-BR")} passos além do seu normal`;
}

/** Which week a review looks at. Early in the week (Sunday to Tuesday) it is the week that just ended, so a review on
    the default day, Sunday, is about the seven days that were actually lived, not the one that just began. */
export function reviewWeekAnchor(day: string): string {
  const wd = new Date(day + "T12:00:00Z").getUTCDay();
  return wd <= 2 ? weekStart(addDaysIso(day, -7)) : weekStart(day);
}

/** The person's review window: it opens on their review day and stays open for two more days. Returns the week the
    review is about (its Sunday) and whether the window is open today. */
export function reviewWindow(today: string, reviewWeekday: number): { weekStart: string; open: boolean } {
  const wd = new Date(today + "T12:00:00Z").getUTCDay();
  const since = (wd - reviewWeekday + 7) % 7;
  return { weekStart: reviewWeekAnchor(addDaysIso(today, -since)), open: since <= 2 };
}

/** The week a review started today is about: the window's week while it is open, otherwise the current week. */
export function reviewTarget(today: string, reviewWeekday: number): string {
  const w = reviewWindow(today, reviewWeekday);
  return w.open ? w.weekStart : weekStart(today);
}

const addDaysIso = (date: string, n: number) => new Date(Date.parse(date + "T00:00:00Z") + n * 86_400_000).toISOString().slice(0, 10);
export const WEEKDAY_NAMES = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"] as const;
/** "todo domingo", "toda segunda-feira", "todo sábado" (gender agreement) */
export const everyWeekday = (i: number) => `${i === 0 || i === 6 ? "todo" : "toda"} ${WEEKDAY_NAMES[i]}`;
