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
| Daily loop | `/hoje`, `/checkin`, `/semana`, `/semana/revisao`, `/metas`, `/metas/mensal`, `/metas/visao`, `/metas/[id]`, `/mundo`, `/eu`, `/conta` | bottom tab bar: **Hoje · Semana · Metas · Mundo · Eu** | Five places, one thumb tap away. |

`src/app/(app)/guard.ts` sends anyone to the first unfinished step: the onboarding, then the plan.

## Screens of the daily loop

| Tab | Screen | What the person does | Methodology |
|---|---|---|---|
| Hoje | `/hoje` | See today's steps with the line step → 1-year goal → 5-year vision for that area; mark done with one tap; yesterday's compensation (water or steps) with one tap | Mechanism 3 (line of sight) |
| Hoje | `/checkin` | Close the day: done / 2-minute version / not done + what got in the way (7 options); one optional sentence; yesterday's open items too | Daily check-in; "O que mais atrapalhou?"; daily one-sentence review |
| Semana | `/semana` | The week Sunday→Saturday with status per day, per-goal consistency and route status, link to the review and to adjust the activities | Weekly consistency, never a streak |
| Semana | `/semana/revisao` | If a goal stalled (< 40%): 3 questions → a visible hypothesis (cause 1–8) → agree or correct → what to do. Otherwise one sentence to carry forward | "Como o app descobre a causa" |
| Metas | `/metas` | The vision declaration on top; each 1-year goal with its number (today → target), route status, "Registrar medição", and the trail Visão → Ano → Semestre → Trimestre → Mês → Hoje; the monthly analysis when due; the guard line | Mechanisms 2–4 |
| Metas | `/metas/mensal` | Monthly analysis, one question per screen: a reading per goal → on route? → does the vision still feel like you (1–7) → one sentence | Monthly review |
| Metas | `/metas/visao`, `/metas/[id]` | Rewrite the vision (new version, history kept); edit a goal (same rules as the plan) | "Reescrever minha visão" always available |
| Mundo | `/mundo` | The game, upright, inside the app; real level, coins from real XP, the horde against the real week | World moves only when life moves |
| Eu | `/eu`, `/conta` | The Life Vision declaration as the hero (values, full vision, rewrite); compensation switch (water/steps); hero, level, the Balance Wheel with focus/guard marked, install instructions, data export/deletion, help, sign out | Privacy and control |

## Rules the screens rely on (all tested)

- Deep analysis (Discovery): 11 questions, up to 15 answers (~15 min): gap, values (laddered: "why does that matter?"), legacy at 80, history, the 5-year vision area by area (asked for a number when vague), self-concordance (laddered), feared self, obstacle. The vision's four areas are seeded from those answers.
- Life Vision (5 years) = declaration (one sentence, 20–220 characters) + four areas + portrait + three values; approved only at ≥ 5/7 recognition and plausibility.
- Every 1-year goal is measurable: indicator, unit, today's value, target (≠ today). The code splits the year linearly into semester, quarters and months on the same indicator (`src/domain/cascade.ts`).
- Route status from the last reading: on route ≥ 90% of the expected progress, attention ≥ 70%, off route below; works for goals that go down; the first two weeks are always on route.
- Compensation: the person chooses water (+250 mL per undone activity, max +1 L) or steps (+1,500, max +6,000). Recomputed until done (a late check-in of yesterday lowers it); zero on a day marked "a vida está pesada"; capped by the database.

- The week repeats on its own: `ensureScheduled` fills the next 7 days with the confirmed activities.
  - It never schedules in the past, never schedules twice (advisory lock) and never overlaps anything.
  - Activities added after the last confirmation wait for the next one.
- Check-in reaches today and yesterday only. A registered activity cannot be changed again (the XP ledger is append-only).
- Skip reasons are a fixed list, enforced by the database.
- One weekly review per person per week; it can only point to the person's own goal.
- Without `ANTHROPIC_API_KEY` nothing the person writes leaves the app, and the privacy copy says so.

## Store publishing

Being installable costs nothing. The App Store needs the Apple Developer Program (US$ 99/year); Google Play charges US$ 25 once. See `docs/DEPLOY.md`.
