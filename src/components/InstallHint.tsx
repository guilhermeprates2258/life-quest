"use client";
/* How to install the app for free: Android/Chrome offer a button; on iPhone it is Safari's "Adicionar à Tela de
   Início". Hidden once the app is already running installed. */
import { useEffect, useState } from "react";

type Prompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

export function InstallHint() {
  const [mode, setMode] = useState<"hidden" | "installed" | "ios" | "prompt" | "other">("hidden");
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const decide = () => setMode(standalone ? "installed" : ios ? "ios" : "other");
    const t = setTimeout(decide, 0);
    const onPrompt = (e: Event) => { e.preventDefault(); setPrompt(e as Prompt); setMode("prompt"); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => { clearTimeout(t); window.removeEventListener("beforeinstallprompt", onPrompt); };
  }, []);
  if (mode === "hidden" || mode === "installed") return null;
  return (
    <div className="panel stack">
      <span className="label">Instalar o app</span>
      {mode === "prompt" && prompt ? (
        <button className="btn ghost" onClick={async () => { await prompt.prompt(); await prompt.userChoice.catch(() => undefined); setPrompt(null); setMode("installed"); }}>Instalar o Life Quest</button>
      ) : mode === "ios" ? (
        <p className="small">No Safari, toque em <b>Compartilhar</b> (o quadrado com a seta) e depois em <b>Adicionar à Tela de Início</b>. O Life Quest abre em tela cheia, como um app.</p>
      ) : (
        <p className="small">No menu do navegador, escolha <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.</p>
      )}
    </div>
  );
}
