"use client";
/* Milestones ticked in place, starring, and parking or resuming a goal: decisions the person makes, recorded on the
   server. A milestone stays locked until its quarter starts (owner, 2026-12-07). */
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { parkGoal, toggleMilestone } from "@/app/plano/actions";
import { starGoal } from "@/app/acoes/actions";

const Lock = () => (
  <svg viewBox="0 0 7 8" width="14" height="16" shapeRendering="crispEdges" aria-hidden="true" style={{ color: "var(--muted)" }}><path d="M2 0h3v1h1v3h1v4H0V4h1V1h1zm0 1v3h3V1z" fill="currentColor" fillRule="evenodd" /></svg>
);

const fmt = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("pt-BR", { day: "numeric", month: "short", timeZone: "UTC" }).replace(".", "");

export function Milestones({ goalId, items, today }: { goalId: string; items: { label: string; date: string; opensOn: string; text: string; done: boolean }[]; today: string }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string>();
  const router = useRouter();
  return (
    <>
      <ol className="milestones" aria-label="Marcos do ano">
        {items.map((m, i) => {
          const locked = !m.done && m.opensOn > today;
          return (
            <li key={m.label} data-done={m.done || undefined} data-late={!m.done && m.date <= today ? true : undefined} data-locked={locked || undefined}>
              <button
                type="button"
                className="tick"
                data-st={m.done ? "done" : "scheduled"}
                aria-pressed={m.done}
                disabled={pending || locked}
                aria-label={locked ? `${m.text}: abre em ${fmt(m.opensOn)}` : `${m.done ? "Desmarcar" : "Marcar como pronto"}: ${m.text}`}
                onClick={() => start(async () => { const r = await toggleMilestone(goalId, i, !m.done); setErr(r?.error); router.refresh(); })}
              >
                {m.done ? "✓" : locked ? <Lock /> : ""}
              </button>
              <span><b>{m.text}</b><small>{m.label} · {locked ? `abre em ${fmt(m.opensOn)}` : `até ${fmt(m.date)}`}{!m.done && m.date <= today ? " · atrasado" : ""}</small></span>
            </li>
          );
        })}
      </ol>
      {err && <p className="err" role="alert">{err}</p>}
    </>
  );
}

export function StarButton({ goalId, starred, title }: { goalId: string; starred: boolean; title: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button type="button" className="star" aria-pressed={starred} disabled={pending} aria-label={starred ? `Tirar a estrela de ${title}` : `Estrelar ${title}`} onClick={() => start(async () => { await starGoal(goalId, !starred); router.refresh(); })}>
      {starred ? "★" : "☆"}
    </button>
  );
}

export function ParkButton({ goalId, parked }: { goalId: string; parked: boolean }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button type="button" className={parked ? "btn ghost small-btn" : "linkbtn"} disabled={pending} onClick={() => start(async () => { await parkGoal(goalId, !parked); router.refresh(); })}>
      {parked ? "Retomar esta meta" : "Estacionar esta meta"}
    </button>
  );
}
