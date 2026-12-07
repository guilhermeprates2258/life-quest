"use client";
/* Installing the app for free. Android/desktop Chrome hand over an install prompt (kept here when it fires, so the
   banner and Configurações can both use it); on iPhone it is Safari's "Adicionar à Tela de Início". Nothing shows
   once the app is running installed. */
import { useEffect, useState } from "react";

type Prompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
type Mode = "hidden" | "installed" | "ios" | "prompt" | "other";

let saved: Prompt | null = null;
const listeners = new Set<() => void>();
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); saved = e as Prompt; listeners.forEach((f) => f()); });
  window.addEventListener("appinstalled", () => { saved = null; listeners.forEach((f) => f()); });
}

function useInstall() {
  const [mode, setMode] = useState<Mode>("hidden");
  useEffect(() => {
    const decide = () => {
      const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      setMode(standalone ? "installed" : saved ? "prompt" : ios ? "ios" : "other");
    };
    const t = setTimeout(decide, 0);
    listeners.add(decide);
    return () => { clearTimeout(t); listeners.delete(decide); };
  }, []);
  const install = async () => {
    if (!saved) return;
    const p = saved;
    await p.prompt();
    const r = await p.userChoice.catch(() => ({ outcome: "dismissed" }));
    saved = null;
    setMode(r.outcome === "accepted" ? "installed" : "other");
  };
  return { mode, install };
}

function Body({ mode, install }: ReturnType<typeof useInstall>) {
  if (mode === "prompt") return <button className="btn" type="button" onClick={install}>Instalar o Life Quest</button>;
  if (mode === "ios") return <p className="small">No Safari, toque em <b>Compartilhar</b> (o quadrado com a seta) e depois em <b>Adicionar à Tela de Início</b>. O Life Quest abre em tela cheia, como um app.</p>;
  return <p className="small">No menu do navegador (⋮), escolha <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.</p>;
}

/** In Configurações: always explains, or says it is already installed. */
export function InstallHint({ bare = false }: { bare?: boolean }) {
  const st = useInstall();
  if (st.mode === "hidden") return null;
  const inner = st.mode === "installed" ? <p className="small">O Life Quest já está instalado neste aparelho.</p> : <Body {...st} />;
  if (bare) return inner;
  return <div className="panel stack"><span className="label">Instalar o app</span>{inner}</div>;
}

const KEY = "lq.install.later";
const LATER_DAYS = 7;

/** The first thing someone sees when they open the link on a phone: an offer to install, until they install it or
    say "agora não" (asked again after a week). */
export function InstallBanner() {
  const st = useInstall();
  const [later, setLater] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => {
      let at = 0;
      try { at = Number(localStorage.getItem(KEY) ?? 0); } catch { /* private window */ }
      setLater(Date.now() - at < LATER_DAYS * 86_400_000);
    }, 0);
    return () => clearTimeout(t);
  }, []);
  if (later || st.mode === "hidden" || st.mode === "installed") return null;
  /* on a desktop without the browser's own prompt there is nothing useful to offer up front */
  if (st.mode === "other" && !window.matchMedia("(pointer: coarse)").matches) return null;
  return (
    <div className="install-sheet" role="dialog" aria-labelledby="install-t">
      {/* eslint-disable-next-line @next/next/no-img-element -- a 44px static icon */}
      <img src="/icons/icon-192.png" alt="" width={44} height={44} />
      <div className="stack" style={{ gap: 6 }}>
        <b id="install-t">Instale o Life Quest</b>
        <p className="small">Abre em tela cheia, direto do seu celular, e pode avisar quando seu herói achar algo.</p>
        <Body {...st} />
      </div>
      <button type="button" className="linkbtn" onClick={() => { try { localStorage.setItem(KEY, String(Date.now())); } catch { /* ignore */ } setLater(true); }}>Agora não</button>
    </div>
  );
}
