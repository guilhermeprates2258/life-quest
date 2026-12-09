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
import { PENALTY, type PenaltyKind } from "@/domain/review";
import { Quarters, Trail } from "@/components/Trail";
import { cascade } from "@/domain/cascade";
import { capacity, fromMin, type Routine } from "@/domain/capacity";
import { selfConcordance } from "@/domain/motivation";
import { MAX_FOCUS, MAX_GUARD } from "@/domain/wheel";
import { anchorPhrase, inSentence } from "@/domain/text";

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

/* ---------------------------------------------------------------- shared: a stepped flow (one question per screen) */
function FlowTop({ step, total, onBack }: { step: number; total: number; onBack?: () => void }) {
  return (
    <div className="flow-top">
      {onBack ? <button className="linkbtn" type="button" onClick={onBack} aria-label="Voltar">← Voltar</button> : <span />}
      <div className="flow-bar" aria-hidden="true">{Array.from({ length: total }, (_, k) => <i key={k} data-on={k <= step} />)}</div>
      <span className="small">{step + 1} de {total}</span>
    </div>
  );
}

const todayLocal = () => new Date().toLocaleDateString("sv-SE");

/* ---------------------------------------------------------------- 1. Life Vision (5 years) */
const VISION_STAGES = ["identities", "portrait", "values", "statement", "check"] as const;
const VISION_FIELD_STAGE: Record<string, number> = { identity: 0, portrait: 1, values: 2, feared: 2, statement: 3, recognition: 4, plausibility: 4 };

/* first access: a coach box per stage says what it is for (the person has not answered any question yet) */
const VISION_GUIDE: [string, string][] = [
  ["Quem você quer ser", "A visão de vida é o norte do Life Quest: as metas e a semana saem dela. Imagine que se passaram 5 anos e deu certo. Escreva uma frase por área, do jeito que alguém veria você vivendo."],
  ["Um dia comum", "Descrever um dia concreto deixa a visão real. Escreva em primeira pessoa e no presente, como se já estivesse acontecendo."],
  ["Seus valores", "Valores servem para decidir quando duas coisas boas disputam o seu tempo. Escolha três palavras que você quer que guiem as suas escolhas."],
  ["Sua declaração", "Uma frase curta que resume tudo. Ela fica no topo da aba Eu e abre cada revisão do mês."],
  ["Conferir", "Se você não se reconhecer, volte e ajuste só o trecho estranho. Dá para reescrever a visão quando quiser, na aba Eu."],
];

export function VisionStep({ seed, quotes, identities, statement: initialStatement, doneHref, guide = false }: { seed: { portrait: string; values: string[]; feared: string; identities?: Record<AxisKey, string> }; quotes: string[]; identities?: Record<AxisKey, string>; statement?: string; doneHref?: string; guide?: boolean }) {
  const router = useRouter();
  const [stage, setStage] = useState(0);
  const [portrait, setPortrait] = useState(seed.portrait);
  const [ids, setIds] = useState<Record<AxisKey, string>>(identities ?? seed.identities ?? { SAUDE: "", RELACOES: "", PESSOAL: "", PROFISSIONAL: "" });
  const [values, setValues] = useState<string[]>([seed.values[0] ?? "", seed.values[1] ?? "", seed.values[2] ?? ""]);
  const [feared, setFeared] = useState(seed.feared);
  const [statement, setStatement] = useState(initialStatement ?? "");
  const [recognition, setRecognition] = useState(0);
  const [plausibility, setPlausibility] = useState(0);
  const [clarity, setClarity] = useState(0);
  const { pending, err, run } = useAction();
  const n = sentenceCount(portrait);
  const bad = (f: string) => err?.field === f || err?.field?.startsWith(f + ".");
  const draft = `Em 5 anos, eu vivo com ${values.filter(Boolean).map((v) => v.toLowerCase()).join(", ").replace(/, ([^,]*)$/, " e $1")}: ${(ids.PROFISSIONAL || ids.SAUDE || "").replace(/[.!?]+$/, "").replace(/^./, (c) => c.toLowerCase())}.`;
  const canNext = [AXIS_KEYS.every((a) => ids[a].trim().length >= 8), portrait.trim().length >= 40 && n >= 2, values.every((v) => v.trim().length >= 2), statement.trim().length >= 20, recognition > 0 && plausibility > 0][stage];
  const save = () =>
    run(
      async () => {
        const r = await P.saveVision({ statement, portrait, identities: ids, values, feared, recognition, plausibility, clarity: clarity || undefined });
        if (r?.field) setStage(VISION_FIELD_STAGE[r.field.split(".")[0]!] ?? stage);
        return r;
      },
      doneHref ? () => router.push(doneHref) : undefined,
    );
  return (
    <>
      {guide && <span className="kicker">Etapa 2 · Visão de vida</span>}
      <FlowTop step={stage} total={VISION_STAGES.length} onBack={stage > 0 ? () => setStage(stage - 1) : undefined} />
      {guide && (
        <div className="guide" role="note">
          <b>Passo {stage + 1} de {VISION_STAGES.length} · {VISION_GUIDE[stage]![0]}</b>
          <p>{VISION_GUIDE[stage]![1]}</p>
        </div>
      )}
      {stage === 0 && (
        <div className="ask">
          <h2>Daqui a 5 anos, deu certo. <em>Quem é você</em> em cada área?</h2>
          <p className="sub">{guide ? "Uma frase concreta por área: o que alguém veria você fazendo." : "Comece pelo que você respondeu nas perguntas. Uma frase concreta por área: o que alguém veria você fazendo."}</p>
          {AXIS_KEYS.map((a) => (
            <label key={a} className="field">
              <span className="label" style={{ color: AXES[a].color }}>{IDENTITY_PREFIX[a]}</span>
              <textarea rows={2} maxLength={200} value={ids[a]} onChange={(e) => setIds((x) => ({ ...x, [a]: e.target.value }))} aria-invalid={bad(`identity.${a}`)} placeholder={IDENTITY_HINT[a]} />
            </label>
          ))}
        </div>
      )}
      {stage === 1 && (
        <div className="ask">
          <h2>Um dia comum, <em>daqui a 5 anos</em></h2>
          <p className="sub">Em primeira pessoa, no presente: onde você acorda, com quem está, o que faz. {n} de 2 a 8 frases.</p>
          {quotes.length > 0 && (
            <div className="quote">
              <span className="kicker" style={{ color: "#b06bff" }}>O que você disse nas perguntas</span>
              {quotes.slice(0, 4).map((q) => <q key={q}>{q}</q>)}
            </div>
          )}
          <textarea value={portrait} onChange={(e) => setPortrait(e.target.value)} maxLength={900} rows={6} aria-label="Retrato do dia comum" aria-invalid={bad("portrait")} placeholder="Acordo às 6h e corro 10 km antes do trabalho. Às 9h estou no laboratório…" />
        </div>
      )}
      {stage === 2 && (
        <div className="ask">
          <h2>Três <em>valores-bússola</em></h2>
          <p className="sub">{guide ? "Não terminam nunca: servem para decidir entre duas opções. Ex.: liberdade, família, coragem." : "Não terminam nunca: servem para decidir entre duas opções. Vieram do que você disse sobre o que importa e sobre o seu legado."}</p>
          <div className="stack" style={{ gap: 8 }}>
            {values.map((v, i) => <input key={i} type="text" maxLength={40} value={v} aria-label={`Valor ${i + 1}`} aria-invalid={bad("values")} onChange={(e) => setValues((x) => x.map((y, k) => (k === i ? e.target.value : y)))} />)}
          </div>
          <details>
            <summary className="small">Eu temido (opcional, só seu)</summary>
            <p className="small">Usado só nas revisões, para lembrar o que você quer evitar.</p>
            <textarea value={feared} onChange={(e) => setFeared(e.target.value)} maxLength={400} aria-label="Eu temido" />
          </details>
        </div>
      )}
      {stage === 3 && (
        <div className="ask">
          <h2>Sua <em>declaração</em></h2>
          <p className="sub">Uma frase que você consiga dizer em voz alta. Ela fica no topo da aba Eu e abre cada análise mensal.</p>
          <textarea value={statement} onChange={(e) => setStatement(e.target.value)} maxLength={220} rows={3} aria-label="Declaração da visão" aria-invalid={bad("statement")} placeholder="Em 5 anos, eu sou… e vivo…" />
          <span className="small">{statement.trim().length} de 20 a 220 caracteres</span>
          {!statement.trim() && values.every(Boolean) && <button type="button" className="linkbtn" onClick={() => setStatement(draft)}>Começar de um rascunho com os seus valores</button>}
        </div>
      )}
      {stage === 4 && (
        <div className="ask">
          <blockquote className="statement">{statement}</blockquote>
          <span className="label">Lendo isto, o quanto você se reconhece como quem quer ser?</span>
          <Scale7 value={recognition} onPick={setRecognition} label="Reconhecimento de 1 a 7" low="nada" high="totalmente" />
          <span className="label">O quanto você acredita que é possível em 5 anos?</span>
          <Scale7 value={plausibility} onPick={setPlausibility} label="Plausibilidade de 1 a 7" low="nada" high="totalmente" />
          {recognition > 0 && recognition < 5 && <p className="small">Abaixo de 5: volte e reescreva só o trecho que soa estranho.</p>}
          <span className="label">E agora, quão clara está a direção da sua vida? <span className="small">(opcional)</span></span>
          <Scale7 value={clarity} onPick={setClarity} label="Clareza da direção de 1 a 7" low="nada clara" high="muito clara" />
        </div>
      )}
      <Err err={err} />
      {!canNext && <p className="small" role="status">{["Escreva uma frase em cada área (pelo menos 8 letras).", "Escreva pelo menos 2 frases e 40 letras.", "Preencha os três valores.", "Escreva a declaração (pelo menos 20 letras).", "Responda as duas escalas."][stage]}</p>}
      {stage < VISION_STAGES.length - 1 ? (
        <button className="btn" disabled={!canNext} onClick={() => setStage(stage + 1)}>Continuar</button>
      ) : (
        <button className="btn" disabled={pending || !canNext} onClick={save}>{pending ? "Salvando…" : "Aprovar minha visão"}</button>
      )}
    </>
  );
}

const IDENTITY_HINT: Record<AxisKey, string> = {
  SAUDE: "Ex.: corro 10 km três vezes por semana e durmo antes das 23h",
  RELACOES: "Ex.: janto com a minha família sem celular quase todas as noites",
  PESSOAL: "Ex.: falo inglês fluente e leio um livro por mês",
  PROFISSIONAL: "Ex.: lidero projetos de robótica que viram produto",
};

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

/* ---------------------------------------------------------------- 4. measurable 1-year goal, traced to the vision */
type GoalInit = { title: string; definitionOfDone: string; priceText: string; pressuredAxes: string[]; priceDecision: string; motives: number[] | null; obstacle: string; ifThen: string; estimatedHours: number; indicator: string; unit: string; baseline: number | null; target: number | null; startDate: string | null; quarterNotes: string[]; kind: string };

const MOTIVES = [
  ["external", "Porque alguém quer ou cobra de mim"],
  ["introjected", "Porque eu me sentiria mal se não fizesse"],
  ["identified", "Porque acredito que é importante"],
  ["intrinsic", "Porque eu gosto, me interessa"],
] as const;

/** Examples that show the shape of a good goal: an outcome in a year, with a number that moves. */
/** For what a number would distort: four milestones, one per quarter (from the last to the first). */
const MILESTONE_EXAMPLES: Record<AxisKey, { title: string; notes: [string, string, string, string] }> = {
  SAUDE: { title: "Dormir bem sem depender de remédio", notes: ["Rotina de sono escrita e testada por 2 semanas", "Celular fora do quarto todas as noites", "Consulta de acompanhamento feita", "Acordo descansado na maioria dos dias"] },
  RELACOES: { title: "Ser presente com a minha família", notes: ["Combinado o jantar sem celular com todos", "Um passeio só nosso por mês, já marcado", "Conversa franca sobre como estamos", "Eles dizem que me sentem presente"] },
  PESSOAL: { title: "Voltar a tocar violão para mim", notes: ["Violão regulado e num lugar à vista", "Três músicas inteiras sem parar", "Tocar para alguém pela primeira vez", "Tocar virou parte da semana"] },
  PROFISSIONAL: { title: "Mudar para a área de robótica", notes: ["Mapa de 10 empresas e conversas com 3 pessoas da área", "Um projeto pequeno publicado", "Cinco candidaturas com portfólio", "Proposta ou estágio na área"] },
};
const GOAL_EXAMPLES: Record<AxisKey, { title: string; indicator: string; unit: string; baseline: string; target: string }[]> = {
  SAUDE: [
    { title: "Correr uma meia maratona (21 km)", indicator: "km corridos sem parar", unit: "km", baseline: "3", target: "21" },
    { title: "Chegar a 80 kg com força", indicator: "peso", unit: "kg", baseline: "92", target: "80" },
  ],
  RELACOES: [
    { title: "Jantar com a família sem celular", indicator: "jantares sem celular por mês", unit: "jantares", baseline: "2", target: "16" },
    { title: "Reatar com amigos antigos", indicator: "encontros com amigos por mês", unit: "encontros", baseline: "0", target: "4" },
  ],
  PESSOAL: [
    { title: "Ler 12 livros no ano", indicator: "livros lidos", unit: "livros", baseline: "0", target: "12" },
    { title: "Inglês para entrevistas", indicator: "nota no teste de inglês", unit: "pontos", baseline: "60", target: "95" },
  ],
  PROFISSIONAL: [
    { title: "Publicar 3 projetos de robótica no GitHub", indicator: "projetos publicados", unit: "projetos", baseline: "0", target: "3" },
    { title: "Renda extra com impressão 3D", indicator: "renda extra por mês", unit: "R$", baseline: "0", target: "1500" },
  ],
};
const GOAL_STAGES = 7;
/** What is missing when "Continuar" is off, so the person never faces a dead button. */
const GOAL_HINT = (kind: "numero" | "marcos") => [
  "Escreva a meta e como vai saber que chegou (pelo menos 4 letras cada).",
  kind === "marcos" ? "Escreva os quatro marcos (pelo menos 3 letras cada)." : "Preencha o que medir, a unidade, o valor de hoje e o de 1 ano (diferente de hoje).",
  "",
  "Responda os quatro motivos, de 1 a 7.",
  "Escreva o preço que a meta vai cobrar.",
  "Escreva o obstáculo e o que você vai fazer quando ele aparecer.",
  "Informe as horas estimadas.",
];
const GOAL_FIELD_STAGE: Record<string, number> = { title: 0, definitionOfDone: 0, indicator: 1, unit: 1, baseline: 1, target: 1, quarterNotes: 1, motives: 3, priceText: 4, pressuredAxes: 4, priceDecision: 4, obstacle: 5, ifThen: 5, estimatedHours: 6, deadlineWeeks: 6 };
const toNum = (s: string) => Number(s.trim().replace(",", "."));

export function GoalStep({ microKey, position, total, routine, guardCount, existing, visionValues, visionLine, doneHref, create }: { microKey: string; position: number; total: number; routine: Routine; guardCount: number; existing: GoalInit | null; visionValues: string[]; visionLine?: string; doneHref?: string; /** a new goal after the plan (Metas → Nova meta) */ create?: boolean }) {
  const router = useRouter();
  const m = microByKey(microKey)!;
  const [stage, setStage] = useState(0);
  const [kind, setKind] = useState<"numero" | "marcos">(existing?.kind === "marcos" ? "marcos" : "numero");
  const [g, setG] = useState({
    title: existing?.title ?? "",
    definitionOfDone: existing?.definitionOfDone ?? "",
    indicator: existing?.indicator ?? "",
    unit: existing?.unit ?? "",
    baseline: existing?.baseline != null ? String(existing.baseline).replace(".", ",") : "",
    target: existing?.target != null ? String(existing.target).replace(".", ",") : "",
    quarterNotes: existing?.quarterNotes?.length === 4 ? existing.quarterNotes : ["", "", "", ""],
    priceText: existing?.priceText ?? "",
    pressuredAxes: existing?.pressuredAxes ?? [],
    obstacle: existing?.obstacle ?? "",
    ifThen: existing?.ifThen ?? "",
    estimatedHours: existing?.estimatedHours ?? 60,
  });
  const [motives, setMotives] = useState({ external: existing?.motives?.[0] ?? 0, introjected: existing?.motives?.[1] ?? 0, identified: existing?.motives?.[2] ?? 0, intrinsic: existing?.motives?.[3] ?? 0 });
  const { pending, err, run } = useAction();
  const set = (p: Partial<typeof g>) => setG((x) => ({ ...x, ...p }));
  const v = goalViability(routine, total, guardCount, { estimatedHours: g.estimatedHours, deadlineWeeks: 52 });
  const motivesDone = Object.values(motives).every((x) => x > 0);
  const sc = motivesDone ? selfConcordance(motives) : null;
  const bad = (f: string) => err?.field === f;
  const b = toNum(g.baseline), t = toNum(g.target);
  const startDate = existing?.startDate ?? todayLocal();
  const measurable = g.baseline.trim() !== "" && g.target.trim() !== "" && Number.isFinite(b) && Number.isFinite(t) && b !== t ? { baseline: b, target: t, startDate } : null;
  const milestonesOk = g.quarterNotes.every((n) => n.trim().length >= 3);
  const quarterDates = cascade({ baseline: 0, target: 4, startDate }).quarters;
  const canNext = [
    g.title.trim().length >= 4 && g.definitionOfDone.trim().length >= 4,
    kind === "marcos" ? milestonesOk : g.indicator.trim().length >= 3 && g.unit.trim().length >= 1 && measurable !== null,
    true,
    motivesDone,
    g.priceText.trim().length >= 4,
    g.obstacle.trim().length >= 4 && g.ifThen.trim().length >= 8,
    g.estimatedHours >= 1,
  ][stage];
  const submit = (priceDecision: "aceito" | "outra_rota") =>
    run(
      async () => {
        if (create && priceDecision === "outra_rota") { router.push("/metas"); return undefined; }
        const r = await (create ? P.saveNewGoal : P.saveGoal)({ microKey, ...g, kind, deadlineWeeks: 52, motives, priceDecision });
        if (r?.field) setStage(GOAL_FIELD_STAGE[r.field] ?? stage);
        return r;
      },
      priceDecision === "outra_rota" ? (create ? undefined : () => { setStage(0); router.refresh(); }) : doneHref ? () => router.push(doneHref) : undefined,
    );
  return (
    <>
      <FlowTop step={stage} total={GOAL_STAGES} onBack={stage > 0 ? () => setStage(stage - 1) : undefined} />
      <span className="tag" style={{ ["--c" as string]: AXES[m.axis].color }}>Meta {position} de {total} · {m.display}</span>
      {stage === 0 && (
        <div className="ask">
          {visionLine && <p className="from-vision"><small>Sua visão em {AXES[m.axis].label}</small>{visionLine}</p>}
          <h2>O que precisa <em>ser verdade em 1 ano</em> para chegar lá?</h2>
          <p className="sub">Um resultado, não um hábito. O hábito vira a atividade do dia a dia depois.</p>
          {existing?.priceDecision === "outra_rota" && <p className="okmsg">Você pediu outra rota. Mude a meta, o alvo ou o escopo até o preço fazer sentido.</p>}
          <label className="field"><span className="label">Meta de 1 ano</span><input type="text" maxLength={120} value={g.title} onChange={(e) => set({ title: e.target.value })} aria-invalid={bad("title")} placeholder={GOAL_EXAMPLES[m.axis][0]!.title} /></label>
          <label className="field"><span className="label">Como vou saber que cheguei</span><input type="text" maxLength={200} value={g.definitionOfDone} onChange={(e) => set({ definitionOfDone: e.target.value })} aria-invalid={bad("definitionOfDone")} placeholder="Ex.: terminei a prova oficial de 21 km" /></label>
          {!g.title && (
            <div className="stack" style={{ gap: 6 }}>
              <span className="small">Exemplos do formato:</span>
              <div className="chips">
                {GOAL_EXAMPLES[m.axis].map((x) => <button key={x.title} type="button" className="chip" onClick={() => { setKind("numero"); set({ title: x.title, indicator: x.indicator, unit: x.unit, baseline: x.baseline, target: x.target }); }}>{x.title}</button>)}
                <button type="button" className="chip" onClick={() => { setKind("marcos"); set({ title: MILESTONE_EXAMPLES[m.axis].title, quarterNotes: [...MILESTONE_EXAMPLES[m.axis].notes] }); }}>{MILESTONE_EXAMPLES[m.axis].title}</button>
              </div>
            </div>
          )}
        </div>
      )}
      {stage === 1 && (
        <div className="ask">
          <h2>Como <em>acompanhar</em> o caminho?</h2>
          <div className="mode" role="group" aria-label="Como acompanhar a meta">
            <button type="button" aria-pressed={kind === "numero"} onClick={() => setKind("numero")}>Um número</button>
            <button type="button" aria-pressed={kind === "marcos"} onClick={() => setKind("marcos")}>Marcos</button>
          </div>
          {kind === "numero" ? (
            <>
              <p className="sub">Um número que você consegue checar todo mês. É ele que diz se você está na rota.</p>
              <div className="grid2">
                <label className="field" style={{ gridColumn: "1 / -1" }}><span className="label">O que medir</span><input type="text" maxLength={60} value={g.indicator} onChange={(e) => set({ indicator: e.target.value })} aria-invalid={bad("indicator")} placeholder={GOAL_EXAMPLES[m.axis][0]!.indicator} /></label>
                <label className="field"><span className="label">Unidade</span><input type="text" maxLength={20} value={g.unit} data-keep="" autoCapitalize="none" onChange={(e) => set({ unit: e.target.value })} aria-invalid={bad("unit")} placeholder={GOAL_EXAMPLES[m.axis][0]!.unit} /></label>
                <span />
                <label className="field"><span className="label">Hoje</span><input type="text" inputMode="decimal" value={g.baseline} onChange={(e) => set({ baseline: e.target.value })} aria-invalid={bad("baseline")} placeholder={GOAL_EXAMPLES[m.axis][0]!.baseline} /></label>
                <label className="field"><span className="label">Em 1 ano</span><input type="text" inputMode="decimal" value={g.target} onChange={(e) => set({ target: e.target.value })} aria-invalid={bad("target")} placeholder={GOAL_EXAMPLES[m.axis][0]!.target} /></label>
              </div>
            </>
          ) : (
            <>
              <p className="sub">Para o que um número distorceria (estar presente, um traço seu, algo que depende de outras pessoas): o que precisa ser verdade ao fim de cada trimestre. Comece pelo último.</p>
              {[3, 2, 1, 0].map((i) => (
                <label key={i} className="field">
                  <span className="label">Marco do T{i + 1} <span className="small">· até {new Date(quarterDates[i]!.date + "T12:00:00Z").toLocaleDateString("pt-BR", { day: "numeric", month: "short", timeZone: "UTC" })}</span></span>
                  <input type="text" maxLength={120} value={g.quarterNotes[i]} aria-invalid={bad("quarterNotes")} onChange={(e) => set({ quarterNotes: g.quarterNotes.map((x, k) => (k === i ? e.target.value : x)) })} placeholder={MILESTONE_EXAMPLES[m.axis].notes[i]} />
                </label>
              ))}
            </>
          )}
        </div>
      )}
      {stage === 2 && kind === "marcos" && (
        <div className="ask">
          <h2>O ano, <em>marco a marco</em></h2>
          {visionLine && <p className="from-vision"><small>Sua visão em {AXES[m.axis].label}</small>{visionLine}</p>}
          <ol className="trail" aria-label="Marcos do ano">
            {[0, 1, 2, 3].map((i) => <li key={i}><span className="t-label">T{i + 1}<small> · até {new Date(quarterDates[i]!.date + "T12:00:00Z").toLocaleDateString("pt-BR", { day: "numeric", month: "short", timeZone: "UTC" })}</small></span><span className="t-value">{g.quarterNotes[i]}</span></li>)}
          </ol>
          <p className="sub">Na autoavaliação do mês você marca o que já está pronto. Um marco atrasado pede atenção; dois, uma decisão.</p>
        </div>
      )}
      {stage === 2 && kind === "numero" && measurable && (
        <div className="ask">
          <h2>O ano, <em>de trás para frente</em></h2>
          <p className="sub">O app divide o caminho em semestre, trimestres e meses. Se quiser, diga o que precisa estar pronto em cada trimestre, começando pelo último.</p>
          <Quarters g={measurable} unit={g.unit} />
          <Trail g={measurable} unit={g.unit} vision={visionLine} today={measurable.startDate} compact />
          <details>
            <summary className="small">Marcos por trimestre (opcional)</summary>
            <div className="stack" style={{ gap: 8 }}>
              {[3, 2, 1, 0].map((i) => (
                <label key={i} className="field"><span className="small">Até o fim do T{i + 1}, já…</span><input type="text" maxLength={120} value={g.quarterNotes[i]} onChange={(e) => set({ quarterNotes: g.quarterNotes.map((x, k) => (k === i ? e.target.value : x)) })} /></label>
              ))}
            </div>
          </details>
        </div>
      )}
      {stage === 3 && (
        <div className="ask">
          <h2>Por que <em>você</em> quer isso?</h2>
          <p className="sub">1 = nada, 7 = totalmente. Metas que são suas duram mais.</p>
          {MOTIVES.map(([k, label]) => (
            <div key={k} className="stack" style={{ gap: 4 }}>
              <span className="small">{label}</span>
              <div className="scale7" role="group" aria-label={label}>
                {[1, 2, 3, 4, 5, 6, 7].map((n) => <button key={n} type="button" aria-pressed={motives[k] === n} onClick={() => setMotives((x) => ({ ...x, [k]: n }))}>{n}</button>)}
              </div>
            </div>
          ))}
          {sc !== null && sc < 0 && <p className="callout">Os motivos de fora pesam mais que os seus. De quem é essa meta? Se for sua, ligue-a a um valor seu{visionValues.length ? ` (${visionValues.join(", ")})` : ""}.</p>}
        </div>
      )}
      {stage === 4 && (
        <div className="ask">
          <h2>O <em>preço</em></h2>
          <p className="sub">Nenhuma meta é de graça. O que ela vai custar nas outras áreas?</p>
          <textarea value={g.priceText} onChange={(e) => set({ priceText: e.target.value })} maxLength={300} aria-label="O preço" aria-invalid={bad("priceText")} placeholder="Ex.: menos noites livres; acordar mais cedo; menos dinheiro para lazer" />
          <span className="small">Quais áreas ela pressiona?</span>
          <div className="chips">
            {AXIS_KEYS.filter((a) => a !== m.axis).map((a) => <button key={a} type="button" className="chip" aria-pressed={g.pressuredAxes.includes(a)} onClick={() => set({ pressuredAxes: g.pressuredAxes.includes(a) ? g.pressuredAxes.filter((x) => x !== a) : [...g.pressuredAxes, a] })}>{AXES[a].label}</button>)}
          </div>
        </div>
      )}
      {stage === 5 && (
        <div className="ask">
          <h2>O que em você <em>pode atrapalhar</em>?</h2>
          <label className="field"><span className="label">Obstáculo</span><input type="text" maxLength={200} value={g.obstacle} onChange={(e) => set({ obstacle: e.target.value })} aria-invalid={bad("obstacle")} placeholder="Ex.: cansaço depois do trabalho" /></label>
          <label className="field"><span className="label">Se isso acontecer, então eu…</span><input type="text" maxLength={240} value={g.ifThen} onChange={(e) => set({ ifThen: e.target.value })} aria-invalid={bad("ifThen")} placeholder="Ex.: calço o tênis e ando só 2 minutos" /></label>
        </div>
      )}
      {stage === 6 && (
        <div className="ask">
          <h2>Cabe na sua <em>semana</em>?</h2>
          <label className="field"><span className="label">Horas totais estimadas no ano</span><input type="number" min={1} max={2000} value={g.estimatedHours} onChange={(e) => set({ estimatedHours: Number(e.target.value) })} aria-invalid={bad("estimatedHours")} /></label>
          <div className="callout" aria-live="polite">
            <p><b>{v.reading === "confortavel" ? "Confortável: cabe com folga." : v.reading === "apertado" ? "Apertado: cabe, mas sem margem para imprevistos." : `Irreal no ritmo atual: levaria cerca de ${Number.isFinite(v.feasibleWeeks) ? v.feasibleWeeks : "∞"} semanas.`}</b></p>
            <p className="small">{(v.hoursPerWeek / Math.max(1, total)).toFixed(1)} h por semana para esta meta · {g.estimatedHours} h × 1,5 de folga contra a falácia do planejamento.</p>
          </div>
        </div>
      )}
      <Err err={err} />
      {!canNext && <p className="small" role="status">{GOAL_HINT(kind)[stage]}</p>}
      {stage < GOAL_STAGES - 1 ? (
        <button className="btn" disabled={!canNext} onClick={() => setStage(stage + 1)}>Continuar</button>
      ) : (
        <>
          <button className="btn" disabled={pending || !canNext} onClick={() => submit("aceito")}>Aceito esse preço</button>
          <button className="linkbtn" disabled={pending} onClick={() => submit("outra_rota")}>Quero outra rota</button>
        </>
      )}
    </>
  );
}

/* ---------------------------------------------------------------- compensation (water or steps) */
export function PenaltyStep({ initial, doneHref }: { initial: PenaltyKind | null; doneHref?: string }) {
  const router = useRouter();
  const [kind, setKind] = useState<PenaltyKind | null>(initial);
  const { pending, err, run } = useAction();
  return (
    <>
      <div className="ask">
        <h2>Se ficar algo <em>sem fazer</em>…</h2>
        <p className="sub">No dia seguinte você compensa com algo bom para o corpo. Escolha a moeda:</p>
        <div className="choices">
          {(["agua", "passos"] as const).map((k) => (
            <button key={k} type="button" className="choice" aria-pressed={kind === k} onClick={() => setKind(k)}>
              <span className="ic" aria-hidden="true">{k === "agua" ? "≈" : "»"}</span>
              <span>{PENALTY[k].label}<small>{k === "agua" ? `+${PENALTY.agua.per} mL por atividade, no máximo +1 L no dia` : `+${PENALTY.passos.per.toLocaleString("pt-BR")} passos por atividade, no máximo +${PENALTY.passos.max.toLocaleString("pt-BR")}`}</small></span>
            </button>
          ))}
        </div>
        <p className="small">Num dia marcado como &ldquo;a vida está pesada&rdquo; não há compensação: o plano encolhe. Se você tem restrição médica de líquidos, escolha passos. Dá para trocar depois na aba Eu.</p>
      </div>
      <Err err={err} />
      <button className="btn" disabled={pending || !kind} onClick={() => run(() => P.setPenaltyKind(kind), doneHref ? () => router.push(doneHref) : undefined)}>Continuar</button>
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
  /* when each activity happens: the times the scheduler found, day by day */
  const when = new Map<string, { day: number; start: number }[]>();
  for (const d of week.days) for (const p of d.placed) when.set(p.id, [...(when.get(p.id) ?? []), { day: d.day, start: p.start }]);
  const draftWeekMin = a.durationMin * WEEKDAYS.filter((_, i) => a.days & (1 << i)).length;
  const over = week.days.filter((d) => d.used > d.ceiling);
  return (
    <>
      <h1>Sua semana, <em>no tempo que você tem</em></h1>
      {/* the daily budget, said up front (owner, 2026-12-08, part 8: "nenhum lugar avisa") */}
      <div className="budget">
        <b>Tempo para as atividades: até {ceilingMin} min por dia</b>
        <span className="small">É o tempo recomendado: metade do seu tempo livre, ajustada pelo estresse que você informou ({weeklyHours.toFixed(1)} h por semana). Some as atividades de cada dia até esse valor. Se passar, o app avisa, mas deixa você confirmar.</span>
      </div>

      <div className="wk-plan">
        <div className="wk-left stack">
          <div className="panel stack">
            <span className="label">Linha de guarda</span>
            <span className="small">Cada área de guarda precisa de pelo menos uma atividade.</span>
            {week.guards.map((g) => <div key={g.micro} className="check" data-ok={g.protected}><span>{microLabel(g.micro)}</span><b>{g.protected ? "✓ protegida" : "✕ sem atividade"}</b></div>)}
          </div>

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
            <span className="small">Esta atividade soma <b>{a.durationMin} min</b> em cada dia marcado ({draftWeekMin} min na semana).</span>
            <label className="field"><span className="small">Âncora: depois de…</span><input type="text" maxLength={80} value={a.anchor} onChange={(e) => set({ anchor: e.target.value })} placeholder="Ex.: escovar os dentes de manhã" /></label>
            <label className="field"><span className="small">Versão de 2 minutos, para os dias difíceis</span><input type="text" maxLength={80} value={a.minimumVersion} onChange={(e) => set({ minimumVersion: e.target.value })} placeholder="Ex.: calçar o tênis e sair na porta" /></label>
            <Err err={err} />
            <button className="btn ghost" disabled={pending || !a.title.trim()} onClick={() => run(() => P.addActivity(a), () => { setA((x) => ({ ...x, title: "", anchor: "", minimumVersion: "" })); router.refresh(); })}>Adicionar atividade</button>
          </div>

          <div className="panel stack">
            <span className="label">Minutos por dia</span>
            {week.days.map((d) => {
              const st = d.used > d.ceiling ? "over" : d.used > 0 ? "ok" : "free";
              return (
                <div key={d.day} className="daybar" data-st={st}>
                  <div className="daybar-h"><span>{WEEKDAYS[d.day]} · {d.placed.map((p) => fromMin(p.start)).join(", ") || "livre"}</span><b>{d.used}/{d.ceiling} min</b></div>
                  <div className="daybar-track" aria-hidden="true"><i style={{ width: `${Math.min(100, (d.used / Math.max(1, d.ceiling)) * 100)}%` }} /></div>
                  {st === "over" && <span className="small">{d.used - d.ceiling} min acima do recomendado</span>}
                </div>
              );
            })}
          </div>
        </div>

        <aside className="wk-right stack" aria-labelledby="wk-acts">
          <span className="label" id="wk-acts">Suas atividades ({activities.length})</span>
          {activities.length === 0 && <p className="small">As atividades aparecem aqui à medida que você adiciona, com os dias e os horários.</p>}
          {activities.map((x) => {
            const out = week.leftOut.includes(x.id);
            const times = [...(when.get(x.id) ?? [])].sort((p, q) => p.day - q.day);
            return (
              <div key={x.id} className="task" data-st={out ? "skipped" : "ok"}>
                <span className="tag" style={{ ["--c" as string]: AXES[microByKey(x.microKey)!.axis].color }}>{x.protectsGuard ? "guarda" : "foco"} · {microLabel(x.microKey)}</span>
                <h3>{x.title}</h3>
                <span className="small">{x.durationMin} min · {PERIOD_LABEL[x.period]}</span>
                <span className="times">{times.map((t) => <span key={t.day}>{WEEKDAYS[t.day]} {fromMin(t.start)}</span>)}</span>
                <span className="small">{anchorPhrase(x.anchor)} · versão de 2 min: {inSentence(x.minimumVersion)}</span>
                {out && <p className="err">Sem horário livre em pelo menos um dos dias. Mude o período, diminua a duração ou tire um dia.</p>}
                <button className="linkbtn" disabled={pending} onClick={() => run(() => P.removeActivity(x.id))}>Remover</button>
              </div>
            );
          })}
        </aside>
      </div>

      {over.length > 0 && week.ok && <p className="small center">Alguns dias passam do tempo recomendado ({over.map((d) => WEEKDAYS[d.day]).join(", ")}). Dá para confirmar assim; se a semana pesar, volte e alivie.</p>}
      <button className="btn" disabled={pending || !week.ok} onClick={() => run(P.confirmWeek, () => router.push("/hoje"))}>{editing ? "Confirmar a semana de novo" : "Confirmar minha semana"}</button>
      {!week.ok && <p className="small center">Para confirmar: cada guarda com uma atividade e cada atividade com um horário livre.</p>}
      {editing && <Link className="btn ghost" href="/hoje">Voltar sem mudar</Link>}
    </>
  );
}
