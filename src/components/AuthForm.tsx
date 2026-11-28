"use client";
import { useActionState } from "react";
import type { FormState } from "@/app/actions";

export function AuthForm({ action, mode }: { action: (s: FormState, f: FormData) => Promise<FormState>; mode: "entrar" | "criar" }) {
  const [state, run, pending] = useActionState(action, undefined);
  return (
    <form action={run} className="stack" noValidate>
      <label className="field">
        <span className="label">E-mail</span>
        <input type="email" name="email" autoComplete="email" required defaultValue={state?.email} aria-invalid={state?.field === "email"} />
      </label>
      <label className="field">
        <span className="label">Senha</span>
        <input type="password" name="password" autoComplete={mode === "criar" ? "new-password" : "current-password"} required minLength={mode === "criar" ? 10 : 1} aria-invalid={state?.field === "password"} aria-describedby={mode === "criar" ? "pw-hint" : undefined} />
        {mode === "criar" && <span id="pw-hint" className="small">Pelo menos 10 caracteres. Uma frase longa é mais forte e mais fácil de lembrar.</span>}
      </label>
      {state?.error && <p className="err" role="alert" aria-live="assertive">{state.error}</p>}
      <button className="btn" disabled={pending}>{pending ? "Um instante…" : mode === "criar" ? "Criar conta" : "Entrar"}</button>
    </form>
  );
}
