# App screens and navigation (Dec 2026)

The app is used upright on a phone. It is installable as a PWA:
- the manifest sets `orientation: portrait` and `display: standalone`;
- the service worker caches only static files;
- an offline page shows when there is no connection;
- a phone turned sideways sees "Gire o celular".

## Three areas

| Area | Routes | Navigation | Why |
|---|---|---|---|
| Entry | `/`, `/entrar`, `/criar-conta`, `/ajuda` | none | Signed-out pages. |
| Focused flows | `/jornada` (onboarding), `/plano` (vision → week) | none (progress dots) | One task at a time; leaving halfway resumes at the same step. |
| Daily loop | `/hoje`, `/checkin`, `/semana`, `/semana/revisao`, `/metas`, `/metas/visao`, `/metas/[id]`, `/mundo`, `/eu`, `/conta` | bottom tab bar: **Hoje · Semana · Metas · Mundo · Eu** | Five places, one thumb tap away. |

`src/app/(app)/guard.ts` sends anyone to the first unfinished step: the onboarding, then the plan.

## Screens of the daily loop

| Tab | Screen | What the person does | Methodology |
|---|---|---|---|
| Hoje | `/hoje` | See today's steps with the line to the goal and value; mark done with one tap; level and week at the top | Mechanism 3 (line of sight) |
| Hoje | `/checkin` | Close the day: done / 2-minute version / not done + what got in the way (7 options); one optional sentence; yesterday's open items too | Daily check-in; "O que mais atrapalhou?"; daily one-sentence review |
| Semana | `/semana` | The week Sunday→Saturday with status per day, per-goal consistency, link to the review and to adjust the activities | Weekly consistency, never a streak |
| Semana | `/semana/revisao` | If a goal stalled (< 40%): 3 questions → a visible hypothesis (cause 1–8) → agree or correct → what to do. Otherwise one sentence to carry forward | "Como o app descobre a causa" |
| Metas | `/metas` | Vision (portrait, values, identities); each 1-year goal with real progress (credited hours; framing switches at 50%), deadline, realism, price, if-then, activities; the guard line | Mechanisms 2–4; Koo & Fishbach |
| Metas | `/metas/visao`, `/metas/[id]` | Rewrite the vision (new version, history kept); edit a goal (same rules as the plan) | "Reescrever minha visão" always available |
| Mundo | `/mundo` | The game, upright, inside the app; real level, coins from real XP, the horde against the real week | World moves only when life moves |
| Eu | `/eu`, `/conta` | Hero, level, the Balance Wheel with focus/guard marked, install instructions, data export/deletion, help, sign out | Privacy and control |

## Rules the screens rely on (all tested)

- The week repeats on its own: `ensureScheduled` fills the next 7 days with the confirmed activities.
  - It never schedules in the past, never schedules twice (advisory lock) and never overlaps anything.
  - Activities added after the last confirmation wait for the next one.
- Check-in reaches today and yesterday only. A registered activity cannot be changed again (the XP ledger is append-only).
- Skip reasons are a fixed list, enforced by the database.
- One weekly review per person per week; it can only point to the person's own goal.
- Without `ANTHROPIC_API_KEY` nothing the person writes leaves the app, and the privacy copy says so.

## Store publishing

Being installable costs nothing. The App Store needs the Apple Developer Program (US$ 99/year); Google Play charges US$ 25 once. See `docs/DEPLOY.md`.
