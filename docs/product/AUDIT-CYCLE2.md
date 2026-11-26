# Cycle 2 — independent audit and fixes

The audit was run by a separate reviewer that had not written the code (read-only, 2026-11-26), over the branch `app-foundation` after Cycle 1. Each finding below has its disposition and the test that now guards it. Nothing was waved through as "acceptable" without saying why.

## Critical

| # | Finding | Fix | Guarded by |
|---|---|---|---|
| C1 | A crisis in the **last** Discovery answer showed "Rodada concluída" with no help; on reload the help disappeared. | The done state shows the help panel too; a crisis now pauses the questions (state stored in `safety_events`, read back on every load). | `ai.test.ts` "a crisis stops the scripted questions"; e2e "a crisis pauses the questions and the game" |

## High

| # | Finding | Fix | Guarded by |
|---|---|---|---|
| H1 | Common Portuguese phrasings ("penso em suicídio", "queria morrer", "me corto", "dormir e não acordar"…) passed as `ok`; accents broke matching. | Screen runs on accent-free text; modal verbs, conjugations and idioms added; false positives checked ("me jogar de cabeça no projeto", "cortar gastos"). | `domain.test.ts` "catches common phrasings…" (12 crisis + 5 must-not-match phrases) |
| H2 | "O jogo fica em pausa" was promised but not implemented; scripted questions continued after a crisis (even the feared-self question). | Crisis → no further questions; `/jogo` redirects to `/ajuda?pausa=1`; the person resumes explicitly ("Estou em segurança e quero continuar"), which is recorded. | e2e (303 to `/ajuda?pausa=1`, resume works) |

## Medium

| # | Finding | Fix | Guarded by |
|---|---|---|---|
| M1 | A crisis sentence from an earlier answer could be stored if the model quoted it later. | Evidence pool excludes every answer that screens as crisis, not only the last. | `ai.test.ts` "a crisis sentence from an earlier answer is never stored"; e2e export check |
| M2 | In-memory rate limiter (per instance, reset on cold start); 11th sign-up from one Wi-Fi blocked; one person could lock another out; scrypt floods could starve the thread pool. | Shared limiter in PostgreSQL (`rate_limits`, hashed keys); layered limits (email+network 8, email 50, network 60, sign-ups per network 30); at most 2 scrypt hashes in parallel. | `plan.db.test.ts` "the shared rate limiter…" |
| M3 | Each autosave after completing the wheel added a history row (corrupting trajectories). | `finalized_at`: autosaves edit one row until the person confirms; DB checks "complete ⇒ no blanks" and "final ⇒ complete". | `db.test.ts` resume test (same row until confirmed) and blank-area refusal |
| M4 | Export missed safety events, discovery sessions, routine, focus/guard, instances, sessions. | Export lists every table that holds personal rows (sessions as dates only; tokens are never stored). | `plan.db.test.ts` export keys; e2e export check |
| M5 | Copy said "ninguém mais vê", but answers go to the AI provider; teens 13–17 had no adult-awareness step. | Copy now names the provider and the purpose; under 18 must confirm a responsible adult knows. | manual review; server-side check in `saveProfile` |
| M6 | Deleting an activity that earned XP failed (SET NULL hit the append-only trigger). | Trigger allows only the "unlink instance" update; amounts stay immutable. | `plan.db.test.ts` "deleting an activity keeps the XP it earned" |
| M7 | Action errors crashed the page; some returned errors were ignored. | `error.tsx` boundary; every button action goes through `guarded()` and shows a message; nothing typed is lost. | e2e "no uncaught page errors" |
| M8 | `/jogo` did not require a finished onboarding. | Requires `nextStep === "concluido"` (and no open safety pause). | e2e "game before a hero exists…" |
| M9 | The wheel ate scroll gestures on phones. | Scores on tap (pointer up, ≤10 px, ≤800 ms); `touch-action: pan-y`. | e2e wheel path (mouse and keyboard) |

## Low

| # | Finding | Disposition |
|---|---|---|
| L1 | Reload during the model call stored a different question than shown. | Fixed: the answer returns the stored question at that position. |
| L2 | Missing DB checks (one open Discovery, statuses, hero name, safety level, cross-owner FKs). | Fixed in `0002`/`0003` (partial unique index, CHECKs, same-owner triggers for activities and instances, one XP row per instance). Remaining: insight valence/intensity are validated by the Zod contract, not by CHECKs. |
| L3 | `Secure` cookie depended on the Host header. | Fixed: decided by configuration (`LQ_INSECURE_COOKIE=1` only for local http). HSTS is left to the hosting platform (Vercel sends it). |
| L4 | Expired sessions never purged; old session kept on new sign-in; deletion without password. | Purge runs opportunistically; sign-in/sign-up end the previous session. Deletion still asks only for typing APAGAR while signed in — accepted: the session is already the proof of identity, and re-asking the password is a candidate for Cycle 3. |
| L5 | NaN position threw a DB error; `createUser` not atomic; sign-up reveals existing email. | Fixed the first two. The third is a documented choice (clear guidance beats hiding it for this audience). |
| L6 | Accessibility/copy: step aria mismatch, 10 px labels, gendered copy, "Tudo bem não saber" after short answers, focus loss. | Fixed aria, 11 px labels, neutral copy, follow-up wording. Focus management on disabled buttons → Cycle 3. |
| L7 | Duplicate branch; unbounded map; silent model failures; `lq.onboarding` left in localStorage. | Fixed all (map removed with the shared limiter; model failures logged without content; storage cleared on sign-out/deletion). |
