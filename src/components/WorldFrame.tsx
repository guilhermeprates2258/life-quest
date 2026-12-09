"use client";
/* The game inside the app frame. When the game turns on its landscape mode with manual control (owner, 2026-12-08,
   part 13, item 7) it asks the app to give it the whole screen: the tab bar and the "turn the phone" notice step aside
   until the game hands the screen back or the person leaves the page. Only a message from this frame is heard. */
import { useEffect, useRef } from "react";

export function WorldFrame() {
  const ref = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== ref.current?.contentWindow) return;
      const d = e.data as { lq?: unknown; on?: unknown } | null;
      if (d && d.lq === "landscape") document.body.classList.toggle("mundo-full", d.on === true);
    };
    window.addEventListener("message", onMsg);
    return () => {
      window.removeEventListener("message", onMsg);
      document.body.classList.remove("mundo-full");
    };
  }, []);
  return <iframe ref={ref} className="world" src="/jogo?app=1" title="O mundo do seu herói" allow="fullscreen; screen-wake-lock" allowFullScreen />;
}
