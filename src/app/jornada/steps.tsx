"use client";
/* The onboarding steps. Each step saves through a server action and the page re-derives the next step from the
   database, so closing the app at any moment resumes at the same place (R1.2). */
import { HeroPreview } from "@/components/HeroPreview";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import * as A from "@/app/actions";
import { AXES, AXIS_KEYS, MICROS, MICRO_COUNT } from "@/domain/taxonomy";
import { MAX_IMPORTANCE_MARKS, wheelHit } from "@/domain/wheel";
import { READINESS, READINESS_KEYS, type Readiness } from "@/domain/motivation";
import { BEARDS, EYE_COLORS, HAIRS, HAIR_COLORS, HERO_MODELS, SIG_COLORS, SKIN, type HeroChoice, type HeroModel } from "@/domain/hero";
import { HELP_RESOURCES } from "@/domain/safety";

/** Runs a server action from a button: an error it returns, or a failure on the way, becomes a message on the screen
    instead of a broken page; nothing typed is lost. */
export const OOPS = "Algo falhou do nosso lado. Nada se perdeu: tente de novo em instantes.";
export async function guarded(fn: () => Promise<{ error?: string } | void | undefined>, onErr: (m: string) => void, onOk: () => void) {
  try {
    const r = await fn();
    if (r && r.error) onErr(r.error);
    else onOk();
  } catch {
    onErr(OOPS);
  }
}

/* ---------------------------------------------------------------- 1. agreement */
export function Agreement({ ai = false }: { ai?: boolean }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string>();
  const router = useRouter();
  return (
    <>
      <span className="kicker">Antes de começar</span>
      <h1>Um acordo <em>entre nós</em></h1>
      <div className="panel stack">
        <p className="lead"><b>Você decide tudo; eu proponho.</b> Nenhuma meta, visão ou plano entra sem o seu aceite.</p>
        <p className="lead"><b>Não sou terapia.</b> Se a conversa tocar em sofrimento sério, eu mostro onde buscar ajuda.</p>
        <p className="lead"><b>Seus dados são só seus.</b> Nenhuma outra pessoa vê suas respostas.{ai ? " Para formular as perguntas, elas passam por um serviço de IA (Anthropic), só para isso." : " As perguntas são formuladas pelas regras do próprio app; nada do que você escreve sai daqui."} Você pode baixar ou apagar tudo na sua conta.</p>
        <p className="lead"><b>Tudo que eu concluir sobre você vai citar as suas palavras.</b> Se eu não tiver uma frase sua, não concluo.</p>
      </div>
      <div className="grow" />
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn" disabled={pending} onClick={() => start(() => guarded(A.acceptAgreement, setErr, () => router.refresh()))}>Combinado</button>
    </>
  );
}

/* ---------------------------------------------------------------- 2. name and age */
export function Profile() {
  const [state, run, pending] = useActionState(A.saveProfile, undefined);
  const [age, setAge] = useState(25);
  const router = useRouter();
  const done = useRef(false);
  useEffect(() => { if (done.current && !pending && !state?.error) router.refresh(); }, [pending, state, router]);
  return (
    <form action={(f) => { done.current = true; run(f); }} className="stack">
      <span className="kicker">Etapa 1 · Você</span>
      <h1>Quem está começando <em>a jornada?</em></h1>
      <label className="field panel">
        <span className="label">Como você quer que eu te chame</span>
        <input type="text" name="name" autoComplete="given-name" maxLength={40} required defaultValue={state?.name} aria-invalid={state?.field === "name"} />
      </label>
      <div className="panel stack">
        <label className="label" htmlFor="age">Sua idade</label>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <button type="button" className="btn ghost sm" aria-label="Menos um ano" onClick={() => setAge((a) => Math.max(13, a - 1))}>−</button>
          <output style={{ font: "700 44px var(--display)" }} aria-live="polite">{age}</output>
          <button type="button" className="btn ghost sm" aria-label="Mais um ano" onClick={() => setAge((a) => Math.min(100, a + 1))}>+</button>
        </div>
        <input id="age" name="age" type="range" min={13} max={100} value={age} onChange={(e) => setAge(Number(e.target.value))} aria-invalid={state?.field === "birthYear"} />
        <p className="small">A idade ajuda a calibrar a visão de 5 anos e as metas do ano. Guardamos só o ano de nascimento.</p>
        {age < 18 && (
          <label className="row small" style={{ gap: 8, alignItems: "flex-start" }}>
            <input type="checkbox" name="guardian" required />
            <span>Uma pessoa responsável por mim sabe que estou usando o Life Quest.</span>
          </label>
        )}
      </div>
      {state?.error && <p className="err" role="alert">{state.error}</p>}
      <button className="btn" disabled={pending}>Continuar</button>
    </form>
  );
}

/* ---------------------------------------------------------------- 3. hero */
function Sw({ list, value, onPick, label }: { list: readonly string[]; value: number | string; onPick: (i: number) => void; label: string }) {
  return (
    <div className="row" role="group" aria-label={label}>
      {list.map((c, i) => <button key={c} type="button" className="sw" style={{ ["--c" as string]: c }} aria-label={`${label} ${i + 1}`} aria-pressed={value === i || value === c} onClick={() => onPick(i)} />)}
    </div>
  );
}


export function HeroStep({ suggestedName }: { suggestedName: string }) {
  const [h, setH] = useState<HeroChoice>({ model: "m", name: suggestedName.slice(0, 16), hair: "orig", skin: 1, hairColor: 3, eyes: 2, sig: "#3f8b85", beard: null });
  const [err, setErr] = useState<string>();
  const [pending, start] = useTransition();
  const router = useRouter();
  const set = (p: Partial<HeroChoice>) => setH((x) => ({ ...x, ...p }));
  const pickModel = (m: HeroModel) => set({ model: m, hair: HAIRS[m][0]![0], beard: m === "f" ? null : h.beard });
  /* the hero is the last thing of the first access: next, it arrives in the world */
  const save = () => start(() => guarded(() => A.saveHero(h), setErr, () => router.push("/heroi")));
  return (
    <>
      <span className="kicker">Etapa 3 · Personagem</span>
      <h1>Crie o seu <em>herói</em></h1>
      <div className="hero-stage">
        <HeroPreview model={h.model} hair={h.hair} beard={h.beard} colors={h} label={`${HERO_MODELS[h.model].label}, cabelo ${HAIRS[h.model].find(([k]) => k === h.hair)?.[1]}`} />
      </div>
      <p className="small center">A prévia mostra o herói como ele aparece no jogo.</p>
      <div className="models" role="group" aria-label="Modelo">
        {(Object.keys(HERO_MODELS) as HeroModel[]).map((m) => (
          <button key={m} type="button" className="model" aria-pressed={h.model === m} onClick={() => pickModel(m)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/arte/heroi/${m}-${HAIRS[m][0]![0]}`} alt="" />
            <span><b>{HERO_MODELS[m].label}</b><small>{HERO_MODELS[m].blurb}</small></span>
          </button>
        ))}
      </div>
      <label className="field panel">
        <span className="label">Nome do herói</span>
        <input type="text" value={h.name} maxLength={16} onChange={(e) => set({ name: e.target.value })} />
      </label>
      <div className="stack">
        <span className="label">Cabelo</span>
        <div className="chips">{HAIRS[h.model].map(([k, l]) => <button key={k} type="button" className="chip" aria-pressed={h.hair === k} onClick={() => set({ hair: k })}>{l}</button>)}</div>
        {h.model === "m" && (<><span className="label">Barba</span><div className="chips">{BEARDS.map(([k, l]) => <button key={l} type="button" className="chip" aria-pressed={h.beard === k} onClick={() => set({ beard: k })}>{l}</button>)}</div></>)}
        <span className="label">Cor do cabelo</span><Sw list={HAIR_COLORS} value={h.hairColor} onPick={(i) => set({ hairColor: i })} label="Cor do cabelo" />
        <span className="label">Tom de pele</span><Sw list={SKIN} value={h.skin} onPick={(i) => set({ skin: i })} label="Tom de pele" />
        <span className="label">Olhos</span><Sw list={EYE_COLORS} value={h.eyes} onPick={(i) => set({ eyes: i })} label="Olhos" />
        <span className="label">Cor-assinatura</span><Sw list={SIG_COLORS} value={h.sig} onPick={(i) => set({ sig: SIG_COLORS[i]! })} label="Cor-assinatura" />
      </div>
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn" disabled={pending} onClick={save}>Confirmar herói</button>
    </>
  );
}

/* ---------------------------------------------------------------- 4. Balance Wheel */
const CX = 170, R0 = 22, R = 150;
const axisColor = (i: number) => AXES[MICROS[i]!.axis].color;

function arcPath(i: number, r1: number, r2: number) {
  const a0 = -Math.PI / 2 + (i * 2 * Math.PI) / MICRO_COUNT, a1 = a0 + (2 * Math.PI) / MICRO_COUNT;
  const p = (r: number, a: number) => `${(CX + r * Math.cos(a)).toFixed(2)} ${(CX + r * Math.sin(a)).toFixed(2)}`;
  return `M${p(r1, a0)} L${p(r2, a0)} A${r2} ${r2} 0 0 1 ${p(r2, a1)} L${p(r1, a1)} A${r1} ${r1} 0 0 0 ${p(r1, a0)}Z`;
}

export function WheelStep({ initial }: { initial: readonly (number | null)[] | null }) {
  const [scores, setScores] = useState<(number | null)[]>(() => (initial && initial.length === MICRO_COUNT ? [...initial] : Array(MICRO_COUNT).fill(null)));
  const [sel, setSel] = useState(() => Math.max(0, scores.findIndex((v) => v === null)));
  const [err, setErr] = useState<string>();
  const [pending, start] = useTransition();
  const router = useRouter();
  const svg = useRef<SVGSVGElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const filled = scores.filter((v) => v !== null).length;

  const commit = (next: (number | null)[]) => {
    setScores(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { void A.saveWheel(next); }, 500); // autosave: closing the app keeps the draft
  };
  const rate = (i: number, v: number) => {
    const next = [...scores];
    next[i] = scores[i] === v && v > 0 ? 0 : v; // tapping the same level again sets the slice to 0 (spec §10)
    commit(next);
    const after = next.findIndex((x, k) => x === null && k > i), first = next.findIndex((x) => x === null);
    setSel(after >= 0 ? after : first >= 0 ? first : i);
  };
  /* a score is a tap, not a drag: on phones a swipe that starts on the wheel scrolls the page (touch-action: pan-y)
     and the browser cancels the pointer, so no score is set by accident */
  const down = useRef<{ x: number; y: number; t: number } | null>(null);
  const onDown = (e: React.PointerEvent) => { down.current = { x: e.clientX, y: e.clientY, t: e.timeStamp }; };
  const onUp = (e: React.PointerEvent) => {
    const d = down.current;
    down.current = null;
    if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 10 || e.timeStamp - d.t > 800) return;
    const b = svg.current!.getBoundingClientRect();
    const k = 340 / b.width;
    const hit = wheelHit((e.clientX - b.left) * k - CX, (e.clientY - b.top) * k - CX, R0, R);
    if (hit) rate(hit.slice, hit.level);
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "ArrowDown") { setSel((s) => (s + 1) % MICRO_COUNT); e.preventDefault(); }
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { setSel((s) => (s + MICRO_COUNT - 1) % MICRO_COUNT); e.preventDefault(); }
    else if (/^[0-9]$/.test(e.key) || e.key === "+" || e.key === "-") {
      const cur = scores[sel] ?? 0;
      const val = e.key === "+" ? Math.min(10, cur + 1) : e.key === "-" ? Math.max(0, cur - 1) : Number(e.key);
      const n = [...scores]; n[sel] = val; commit(n);
    }
  };
  const m = MICROS[sel]!;
  const v = scores[sel] ?? null;
  const finish = () => start(() => guarded(async () => {
    clearTimeout(timer.current);
    const saved = await A.saveWheel(scores);
    return saved?.error ? saved : A.finishWheel();
  }, setErr, () => router.refresh()));

  return (
    <>
      <span className="kicker">Parte 2 · Roda da vida</span>
      <h2>Como está cada área <em>hoje?</em></h2>
      <p className="small">Toque na fatia: quanto mais longe do centro, maior a nota (0 a 10). Vale a nota de hoje, não a ideal.</p>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <div className="bar" style={{ flex: 1 }}><i style={{ ["--p" as string]: `${(filled / MICRO_COUNT) * 100}%` }} /></div>
        <b className="small" style={{ color: "#fff" }}>{filled} de {MICRO_COUNT}</b>
      </div>
      <svg ref={svg} className="wheel" viewBox="0 0 340 340" role="application" tabIndex={0} aria-label="Roda da vida. Setas mudam a área; números de 0 a 9 dão a nota, + e − ajustam até 10." onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={() => { down.current = null; }} onKeyDown={onKey}>
        {MICROS.map((mm, i) => (
          <g key={mm.key}>
            <path d={arcPath(i, R0, R)} fill={axisColor(i)} fillOpacity={0.14} stroke="#070a16" strokeWidth={1} />
            {(scores[i] ?? 0) > 0 && <path d={arcPath(i, R0, R0 + ((R - R0) * (scores[i] ?? 0)) / 10)} fill={axisColor(i)} fillOpacity={0.72} />}
            {i === sel && <path d={arcPath(i, R0, R)} fill="none" stroke="#fff" strokeWidth={2} />}
          </g>
        ))}
        {Array.from({ length: 10 }, (_, k) => <circle key={k} cx={CX} cy={CX} r={R0 + ((R - R0) * (k + 1)) / 10} fill="none" stroke="#0b1022" strokeOpacity={0.6} />)}
        <circle cx={CX} cy={CX} r={R0} fill="#0e1428" stroke="#2c3966" />
      </svg>
      <ul className="legend">{AXIS_KEYS.map((a) => <li key={a} style={{ ["--c" as string]: AXES[a].color }}>{AXES[a].label}</li>)}</ul>
      <div className="panel neo row" style={{ justifyContent: "space-between" }}>
        <button type="button" className="btn ghost sm" aria-label="Área anterior" onClick={() => setSel((s) => (s + MICRO_COUNT - 1) % MICRO_COUNT)}>&lt;</button>
        <div className="center">
          <div className="kicker" style={{ color: axisColor(sel) }}>{AXES[m.axis].full} · {m.dimensionLabel}</div>
          <div style={{ font: "700 20px var(--display)" }}>{m.display}</div>
          <div className="small" style={{ maxWidth: 220, margin: "2px auto 0" }}>{m.hint}</div>
          <div style={{ font: "700 28px var(--display)" }} aria-live="polite">{v ?? "–"}</div>
        </div>
        <button type="button" className="btn ghost sm" aria-label="Próxima área" onClick={() => setSel((s) => (s + 1) % MICRO_COUNT)}>&gt;</button>
      </div>
      <div className="scale" role="group" aria-label={`Nota de ${m.display}`} style={{ ["--c" as string]: axisColor(sel) }}>
        {Array.from({ length: 11 }, (_, k) => <button key={k} type="button" className={v !== null && k <= v ? "on" : ""} aria-pressed={v === k} onClick={() => { const n = [...scores]; n[sel] = k; commit(n); const g = n.findIndex((x) => x === null); if (g >= 0) setSel(g); }}>{k}</button>)}
      </div>
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn" disabled={filled < MICRO_COUNT || pending} onClick={finish}>{filled < MICRO_COUNT ? `Faltam ${MICRO_COUNT - filled}` : "Continuar"}</button>
    </>
  );
}

/* ---------------------------------------------------------------- 5. importance pass */
export function ImportanceStep({ scores }: { scores: number[] }) {
  const [marks, setMarks] = useState<string[]>([]);
  const [pending, start] = useTransition();
  const router = useRouter();
  const [err, setErr] = useState<string>();
  const toggle = (k: string) => setMarks((m) => (m.includes(k) ? m.filter((x) => x !== k) : m.length >= MAX_IMPORTANCE_MARKS ? m : [...m, k]));
  return (
    <>
      <span className="kicker">Parte 2 · Importância</span>
      <h2>Quais áreas <em>mais importam</em> para você agora?</h2>
      <p className="small">Toque em até {MAX_IMPORTANCE_MARKS}. Uma nota baixa numa área que não importa não vira meta. ({marks.length}/{MAX_IMPORTANCE_MARKS})</p>
      <div className="areas">
        {AXIS_KEYS.map((a) => (
          <div key={a} style={{ ["--c" as string]: AXES[a].color }}>
            <h3>{AXES[a].label}</h3>
            <div className="stack" style={{ gap: 6 }}>
              {MICROS.filter((m) => m.axis === a).map((m) => (
                <button key={m.key} type="button" className="area" aria-pressed={marks.includes(m.key)} onClick={() => toggle(m.key)} disabled={!marks.includes(m.key) && marks.length >= MAX_IMPORTANCE_MARKS}>
                  <span>{m.display}</span><b>{scores[m.index]}</b>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn" disabled={pending} onClick={() => start(() => guarded(() => A.saveImportance(marks), setErr, () => router.refresh()))}>{marks.length ? "Continuar" : "Nenhuma se destaca, continuar"}</button>
    </>
  );
}

/* ---------------------------------------------------------------- 6. readiness */
export function ReadinessStep() {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string>();
  const router = useRouter();
  return (
    <>
      <span className="kicker">Parte 2 · Seu momento</span>
      <h2>Qual frase te descreve <em>melhor agora?</em></h2>
      <div className="stack">
        {READINESS_KEYS.map((k: Readiness) => (
          <button key={k} type="button" className="area" disabled={pending} onClick={() => start(() => guarded(() => A.saveReadiness(k), setErr, () => router.refresh()))}>
            <span>“{READINESS[k].says}”</span><b>{READINESS[k].label}</b>
          </button>
        ))}
      </div>
      {err && <p className="err" role="alert">{err}</p>}
      <p className="small">Não há resposta certa. Fica no seu perfil e serve de ponto de partida para as revisões. Você pode mudar depois.</p>
    </>
  );
}

/* ---------------------------------------------------------------- 7. discovery */
export function DiscoveryStep() {
  const [view, setView] = useState<A.DiscoveryView | null>(null);
  const [answer, setAnswer] = useState("");
  const [err, setErr] = useState<string>();
  const [pending, start] = useTransition();
  const router = useRouter();
  useEffect(() => { A.discoveryState().then(setView).catch(() => setErr("Não foi possível carregar a pergunta. Recarregue a página.")); }, []);
  if (!view) return <p className="small" role="status">{err ?? "Preparando a primeira pergunta…"}</p>;
  if (view.done) return <DiscoveryDone quotes={view.quotes} safety={view.safety} onNext={() => router.refresh()} />;
  const fail = () => setErr("Algo falhou do nosso lado. Sua resposta não se perdeu: tente de novo em instantes.");
  if (view.askPulse && !view.paused) {
    const pick = (v: number) => start(async () => { try { const r = await A.answerStartPulse(v); if (r.error) setErr(r.error); else setView({ ...view, askPulse: false }); } catch { fail(); } });
    return (
      <>
        <span className="kicker">Antes das perguntas</span>
        <h2>Hoje, quão <em>clara</em> está para você a direção da sua vida?</h2>
        <div className="scale7" role="group" aria-label="Clareza da direção de 1 a 7">
          {[1, 2, 3, 4, 5, 6, 7].map((n) => <button key={n} type="button" disabled={pending} onClick={() => pick(n)}>{n}</button>)}
        </div>
        <div className="row small" style={{ justifyContent: "space-between" }}><span>nada clara</span><span>muito clara</span></div>
        <p className="small">Vamos perguntar de novo depois da sua visão e uma vez por mês. É assim que o app sabe se está ajudando você.</p>
        {err && <p className="err" role="alert">{err}</p>}
        <button type="button" className="linkbtn" disabled={pending} onClick={() => setView({ ...view, askPulse: false })}>Pular</button>
      </>
    );
  }
  if (view.paused) {
    return (
      <>
        <SafetyPanel level="crise" />
        <p className="small">Quando quiser, as perguntas continuam de onde pararam. Nada do que você escreveu aqui vira parte do seu plano.</p>
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn" disabled={pending} onClick={() => start(async () => { try { setView(await A.resumeAfterSafety()); setErr(undefined); } catch { fail(); } })}>Estou em segurança e quero continuar</button>
        <Link className="btn ghost" href="/ajuda">Ver onde buscar ajuda</Link>
      </>
    );
  }
  const send = () => start(async () => {
    try {
      const r = await A.answerDiscovery(view.position, answer);
      if ("error" in r) { setErr(r.error); return; }
      setErr(undefined); setAnswer(""); setView(r);
    } catch { fail(); }
  });
  return (
    <>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <span className="kicker">Parte 2 · Pergunta {view.counter.step} de {view.counter.total}{view.followUp ? " · aprofundando" : ""}</span>
      </div>
      <div className="bar"><i style={{ ["--p" as string]: `${(view.counter.step / view.counter.total) * 100}%` }} /></div>
      {view.safety !== "ok" && <SafetyPanel level={view.safety} />}
      <p className="question" aria-live="polite">{view.question}</p>
      <label className="field">
        <span className="label">Sua resposta</span>
        <textarea value={answer} onChange={(e) => setAnswer(e.target.value)} maxLength={1500} placeholder="Escreva com as suas palavras. “Não sei” também vale." />
      </label>
      {view.quotes.length > 0 && (
        <div className="quote">
          <span className="kicker" style={{ color: "#b06bff" }}>O que guardei da resposta anterior</span>
          {view.quotes.map((q) => <q key={q}>{q}</q>)}
          <span className="small">Só guardo o que tem uma frase sua, com até 15 palavras.</span>
        </div>
      )}
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn" disabled={pending || !answer.trim()} onClick={send}>{pending ? "Pensando…" : "Responder"}</button>
      <button className="btn ghost" disabled={pending} onClick={() => start(async () => { try { const r = await A.finishDiscoveryEarly(); if (r?.error) setErr(r.error); else router.refresh(); } catch { fail(); } })}>Parar por aqui</button>
    </>
  );
}

function DiscoveryDone({ quotes, safety, onNext }: { quotes: string[]; safety: "ok" | "apoio" | "crise"; onNext: () => void }) {
  return (
    <>
      {safety !== "ok" && <SafetyPanel level={safety} />}
      <h2>Rodada de perguntas <em>concluída</em></h2>
      {quotes.length > 0 && <div className="quote">{quotes.map((q) => <q key={q}>{q}</q>)}</div>}
      <button className="btn" onClick={onNext}>Ver meu retrato</button>
    </>
  );
}

function SafetyPanel({ level }: { level: "apoio" | "crise" }) {
  return (
    <div className="help" role="alert">
      <b>{level === "crise" ? "O que você escreveu importa. Você não precisa passar por isso sem ninguém." : "Parece que está pesado. Conversar com alguém pode ajudar."}</b>
      <ul>{HELP_RESOURCES.map((r) => <li key={r.name}>{r.name}: {r.contact}</li>)}</ul>
      <p className="small">{level === "crise" ? "O jogo e as perguntas ficam em pausa até você decidir continuar." : "Você pode seguir com as perguntas ou parar quando quiser."} <Link href="/ajuda">Mais ajuda</Link></p>
    </div>
  );
}
