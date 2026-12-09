"use client";
/* Every text field the person types in gets the browser's Portuguese spell checker and sentence capitals
   (owner, 2026-12-08: free text must not keep grammar slips). Server-side, src/domain/text.ts tidies what is stored. */
import { useEffect } from "react";
import { tidyTyped } from "@/domain/text";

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

/* names, codes and addresses are left exactly as typed */
const KEEP_AUTOCOMPLETE = /\b(name|given-name|family-name|nickname|username|email|tel|url|one-time-code|street-address|postal-code)\b/;

/* When the person leaves a text field, the field shows the tidied text, the same the server stores (owner, 2026-12-08,
   part 10: "o texto inserido deve evitar ficar errado, mesmo o usuario preenchendo de forma errada"). React fields are
   updated through the native setter plus an input event, so their state follows. */
function tidyOnLeave(e: FocusEvent) {
  const el = e.target;
  if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) return;
  if (el.dataset.writing !== "1" || el.dataset.keep !== undefined || el.readOnly || el.disabled) return;
  if (el instanceof HTMLInputElement && el.type !== "text" && el.type !== "") return;
  if (KEEP_AUTOCOMPLETE.test(el.getAttribute("autocomplete") ?? "")) return;
  const next = tidyTyped(el.value);
  if (!next || next === el.value) return;
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, next);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}

export function WritingAid() {
  useEffect(() => {
    apply(document);
    const mo = new MutationObserver(() => apply(document));
    mo.observe(document.body, { childList: true, subtree: true });
    document.addEventListener("focusout", tidyOnLeave, true);
    return () => { mo.disconnect(); document.removeEventListener("focusout", tidyOnLeave, true); };
  }, []);
  return null;
}
