"use client";
/* Last line of defence: any error while rendering shows a calm message and a retry, never a stack trace. What was
   already saved stays saved, because every step writes to the database before moving on. */
import Link from "next/link";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="shell">
      <div className="grow" />
      <h1>Algo falhou <em>do nosso lado</em></h1>
      <p className="lead">O que você já tinha salvo continua salvo. Tente de novo; se continuar, volte daqui a pouco.</p>
      <div className="grow" />
      <button className="btn" onClick={reset}>Tentar de novo</button>
      <Link className="btn ghost" href="/jornada">Voltar para a jornada</Link>
      <p className="small center">Se estiver difícil por outro motivo, <Link href="/ajuda">veja onde buscar ajuda</Link>.</p>
    </main>
  );
}
