"use client";
/* "Registrar medição": one number for the goal's indicator. The route status is recomputed on the server. */
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { measureGoal } from "@/app/plano/actions";

export function MeasureForm({ goalId, unit, indicator, last }: { goalId: string; unit: string; indicator: string; last: number | null }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(last != null ? String(last).replace(".", ",") : "");
  const [err, setErr] = useState<string>();
  const [pending, start] = useTransition();
  const router = useRouter();
  if (!open) return <button type="button" className="btn ghost small-btn" onClick={() => setOpen(true)}>Registrar medição</button>;
  return (
    <form
      className="measure"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await measureGoal(goalId, value);
          if (r?.error) setErr(r.error);
          else { setErr(undefined); setOpen(false); router.refresh(); }
        });
      }}
    >
      <label className="field">
        <span className="label">{indicator}, hoje</span>
        <span className="row" style={{ gap: 8 }}>
          <input type="text" inputMode="decimal" autoFocus value={value} onChange={(e) => setValue(e.target.value)} aria-invalid={!!err} style={{ flex: 1 }} />
          <span className="small">{unit}</span>
        </span>
      </label>
      {err && <p className="err" role="alert">{err}</p>}
      <div className="row" style={{ gap: 12 }}>
        <button className="btn" disabled={pending || !value.trim()}>{pending ? "Salvando…" : "Salvar"}</button>
        <button type="button" className="linkbtn" onClick={() => setOpen(false)}>Cancelar</button>
      </div>
    </form>
  );
}
