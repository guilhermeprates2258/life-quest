"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { completePenalty } from "@/app/plano/actions";

export function PenaltyCard({ day, text, missed, done }: { day: string; text: string; missed: number; done: boolean }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <div className="penalty" data-done={done || undefined} role="status">
      <span className="ic" aria-hidden="true">{done ? "✓" : "+"}</span>
      <div>
        <b>Compensação de ontem</b>
        <p>{done ? "Feita. Dívida zerada." : `${missed} ${missed === 1 ? "atividade ficou" : "atividades ficaram"} sem fazer: ${text}.`}</p>
      </div>
      {!done && <button type="button" className="tick" disabled={pending} aria-label="Cumpri a compensação" onClick={() => start(async () => { await completePenalty(day); router.refresh(); })}>✓</button>}
    </div>
  );
}
