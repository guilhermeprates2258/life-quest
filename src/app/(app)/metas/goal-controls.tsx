"use client";
/* Milestones ticked in place, and parking or resuming a goal: decisions the person makes, recorded on the server. */
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { parkGoal, toggleMilestone } from "@/app/plano/actions";

const fmt = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("pt-BR", { day: "numeric", month: "short", timeZone: "UTC" }).replace(".", "");

export function Milestones({ goalId, items, today }: { goalId: string; items: { label: string; date: string; text: string; done: boolean }[]; today: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <ol className="milestones" aria-label="Marcos do ano">
      {items.map((m, i) => (
        <li key={m.label} data-done={m.done || undefined} data-late={!m.done && m.date <= today ? true : undefined}>
          <button type="button" className="tick" aria-pressed={m.done} disabled={pending} aria-label={`${m.done ? "Desmarcar" : "Marcar como pronto"}: ${m.text}`} onClick={() => start(async () => { await toggleMilestone(goalId, i, !m.done); router.refresh(); })}>{m.done ? "✓" : ""}</button>
          <span><b>{m.text}</b><small>{m.label} · até {fmt(m.date)}{!m.done && m.date <= today ? " · atrasado" : ""}</small></span>
        </li>
      ))}
    </ol>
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
