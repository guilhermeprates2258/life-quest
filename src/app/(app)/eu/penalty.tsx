"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setPenaltyKind } from "@/app/plano/actions";
import { PENALTY, type PenaltyKind } from "@/domain/review";

/** Water or steps: the person's choice, changeable any time. */
export function PenaltySwitch({ kind }: { kind: PenaltyKind | null }) {
  const [pending, start] = useTransition();
  const [cur, setCur] = useState(kind);
  const router = useRouter();
  return (
    <div className="mode" role="group" aria-label="Compensação de um dia incompleto">
      {(["agua", "passos"] as const).map((k) => (
        <button key={k} type="button" aria-pressed={cur === k} disabled={pending} onClick={() => start(async () => { setCur(k); await setPenaltyKind(k); router.refresh(); })}>
          {PENALTY[k].label}
        </button>
      ))}
    </div>
  );
}
