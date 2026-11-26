"use client";
/* After signing out or deleting the account, forget the copy of name and hero the game keeps in this browser, so the
   next person on a shared device does not see it. */
import { useEffect } from "react";

export const GAME_STORAGE_KEY = "lq.onboarding.v2";

export function ClearLocal() {
  useEffect(() => {
    try {
      localStorage.removeItem(GAME_STORAGE_KEY);
    } catch {
      /* storage unavailable: nothing to clear */
    }
  }, []);
  return null;
}
