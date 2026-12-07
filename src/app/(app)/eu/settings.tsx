"use client";
/* Configurações: the review day (the weekly review card shows on this day and the two after it). */
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setReviewDay } from "@/app/plano/actions";
import { WEEKDAYS } from "@/domain/plan";

export function ReviewDayPicker({ day }: { day: number }) {
  const [cur, setCur] = useState(day);
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <div className="stack" style={{ gap: 6 }}>
      <div className="weekpick" role="radiogroup" aria-label="Dia da revisão da semana">
        {WEEKDAYS.map((w, i) => (
          <button key={w} type="button" role="radio" aria-checked={cur === i} disabled={pending} onClick={() => start(async () => {
            setCur(i);
            const r = await setReviewDay(i);
            setMsg(r?.error ?? "Salvo.");
            router.refresh();
          })}>{w}</button>
        ))}
      </div>
      <p className="small" role="status">{msg}</p>
    </div>
  );
}
