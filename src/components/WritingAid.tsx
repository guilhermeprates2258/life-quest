"use client";
/* Every text field the person types in gets the browser's Portuguese spell checker and sentence capitals
   (owner, 2026-12-08: free text must not keep grammar slips). Server-side, src/domain/text.ts tidies what is stored. */
import { useEffect } from "react";

const SKIP = new Set(["email", "password", "number", "tel", "url", "search", "time", "date"]);

function apply(root: ParentNode) {
  root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("textarea, input").forEach((el) => {
    if (el instanceof HTMLInputElement && (SKIP.has(el.type) || el.inputMode === "numeric" || el.inputMode === "decimal")) return;
    if (el.dataset.writing) return;
    el.dataset.writing = "1";
    el.spellcheck = true;
    el.lang = "pt-BR";
    if (!el.getAttribute("autocapitalize")) el.setAttribute("autocapitalize", "sentences");
    if (!el.getAttribute("autocorrect")) el.setAttribute("autocorrect", "on");
  });
}

export function WritingAid() {
  useEffect(() => {
    apply(document);
    const mo = new MutationObserver(() => apply(document));
    mo.observe(document.body, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, []);
  return null;
}
