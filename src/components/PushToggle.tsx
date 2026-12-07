"use client";
/* Notifications on/off for this device. On iPhone they only work with the app installed on the home screen
   (iOS 16.4+), so the toggle says so instead of failing. */
import { useEffect, useState } from "react";
import { pushPublicKey, subscribePush, unsubscribePush } from "@/app/push-actions";

type State = "loading" | "unsupported" | "ios-install" | "denied" | "off" | "on";

const b64 = (s: string) => {
  const pad = "=".repeat((4 - (s.length % 4)) % 4);
  const raw = atob((s + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

export function PushToggle() {
  const [st, setSt] = useState<State>("loading");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const t = setTimeout(async () => {
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
      const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return setSt(ios && !standalone ? "ios-install" : "unsupported");
      if (Notification.permission === "denied") return setSt("denied");
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      setSt(sub ? "on" : "off");
    }, 0);
    return () => clearTimeout(t);
  }, []);
  const turnOn = async () => {
    setBusy(true); setMsg("");
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") { setSt(perm === "denied" ? "denied" : "off"); return; }
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;
      const key = await pushPublicKey();
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key) });
      const r = await subscribePush(sub.toJSON());
      if (r.error) { await sub.unsubscribe(); setMsg(r.error); setSt("off"); return; }
      setSt("on"); setMsg("Pronto. Deve chegar uma notificação de teste agora.");
    } catch {
      setMsg("Não deu para ligar as notificações neste navegador.");
    } finally { setBusy(false); }
  };
  const turnOff = async () => {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) { await unsubscribePush(sub.endpoint); await sub.unsubscribe(); }
      setSt("off"); setMsg("Notificações desligadas neste aparelho.");
    } finally { setBusy(false); }
  };
  if (st === "loading") return null;
  return (
    <div className="stack" style={{ gap: 6 }}>
      <p className="small">Uma mensagem por dia do seu herói, no começo da manhã: o primeiro passo do dia, o que ele achou e o dia da revisão. Se você sumir, elas ficam mais raras.</p>
      {st === "unsupported" && <p className="small">Este navegador não recebe notificações.</p>}
      {st === "ios-install" && <p className="small">No iPhone, as notificações funcionam com o app instalado: instale pela opção abaixo e ligue por aqui, de dentro do app.</p>}
      {st === "denied" && <p className="small">As notificações estão bloqueadas para este site nas configurações do navegador.</p>}
      {st === "off" && <button className="btn ghost" type="button" disabled={busy} onClick={turnOn}>Ligar notificações</button>}
      {st === "on" && <button className="btn ghost" type="button" disabled={busy} onClick={turnOff}>Desligar notificações</button>}
      {msg && <p className="small" role="status">{msg}</p>}
    </div>
  );
}
