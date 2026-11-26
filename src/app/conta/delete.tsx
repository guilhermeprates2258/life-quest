"use client";
import { useActionState } from "react";
import { deleteMyAccount } from "@/app/actions";

export function DeleteAccount() {
  const [state, run, pending] = useActionState(deleteMyAccount, undefined);
  return (
    <form action={run} className="stack">
      <label className="field">
        <span className="label">Digite APAGAR para confirmar</span>
        <input type="text" name="confirm" autoComplete="off" />
      </label>
      {state?.error && <p className="err" role="alert">{state.error}</p>}
      <button className="btn danger" disabled={pending}>Apagar tudo</button>
    </form>
  );
}
