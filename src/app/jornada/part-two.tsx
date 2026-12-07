"use client";
/* The second part of the onboarding starts when the person chooses: a short card says what comes and why, then the
   wheel opens. The world stays one tap away. */
import Link from "next/link";
import { useState } from "react";

export function PartTwo({ children }: { children: React.ReactNode }) {
  const [go, setGo] = useState(false);
  if (go) return <>{children}</>;
  return (
    <>
      <span className="kicker">Parte 2 · Montar o plano</span>
      <h1>Agora, <em>de onde você parte</em></h1>
      <div className="guide" role="note">
        <b>O que vem agora</b>
        <ol>
          <li><b>Roda da vida</b>: uma nota de 0 a 10 para 24 áreas. Uns 2 minutos.</li>
          <li><b>Importância</b>: marque o que mais pesa para você agora.</li>
          <li><b>Perguntas</b>: algumas perguntas curtas sobre o que você quer. Pode parar quando quiser.</li>
          <li><b>Plano</b>: foco, metas de 1 ano e a semana que cabe no seu tempo.</li>
        </ol>
        <p className="small">Fica tudo salvo a cada passo. Dá para fechar e voltar depois do mesmo ponto.</p>
      </div>
      <button className="btn" type="button" onClick={() => setGo(true)}>Começar a parte 2</button>
      <Link className="btn ghost" href="/heroi">Voltar para o mundo</Link>
    </>
  );
}
