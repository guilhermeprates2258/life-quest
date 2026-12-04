# Progress log (master protocol)

Persistent record so work can resume in any session. Newest entry first.

## Current state

- **Phase:** post-consolidation — Life Vision → measurable cascade → daily steps, with monthly analysis and compensation (see the 2026-12-02 21:42 entry).
- **Branch:** `app-foundation` (PR #2 into `main`).
- **Next exact action:** the owner follows `docs/DEPLOY.md` (Vercel + Neon, free); then roadmap item 2 (milestones and the double gate).

## How to run it locally

```bash
# PostgreSQL 16 with a lifequest/lifequest role and two databases: lifequest, lifequest_test
npm ci
DATABASE_URL=postgres://lifequest:lifequest@localhost:5432/lifequest npm run db:migrate
npm run build
LQ_INSECURE_COOKIE=1 DATABASE_URL=postgres://lifequest:lifequest@localhost:5432/lifequest npm start   # http://localhost:3000 (plain http only locally)
# checks
npm run typecheck && npm run lint
TEST_DATABASE_URL=postgres://lifequest:lifequest@localhost:5432/lifequest_test npm test
python3 e2e/onboarding.py && python3 e2e/personas.py   # need the server above running
```

Without `ANTHROPIC_API_KEY` the Discovery runs on the deterministic rules (questions from the code, signals from literal quotes). With it, the model proposes and the code validates.

## 2026-12-03 — Product evolution, step 1 (diagnosis + safe changes)

Asked: act as product director; diagnose, decide, implement low/medium-risk improvements, test, document; preserve
what works; never confuse a good idea with a proven improvement. See `docs/product/DECISIONS.md` (D1–D5).

- Compensation no longer bills a return after an absence (welcome-back card instead).
- Goals: a number **or** four quarterly milestones; milestones ticked on Metas and in the monthly analysis.
- Monthly analysis ends in a decision per off-route goal (keep / adjust / park); parked goals stop scheduling and can be resumed.
- Clarity pulse (1–7) before Discovery, after the vision and monthly: the outcome measure for validation.
- Honest copy on the readiness screen.
- Migration `0008` (additive). Checks: 138 unit/DB, 69/69 browser, 11/11 personas.

## 2026-12-02 21:42 — Life Vision, measurable cascade, monthly analysis, compensation

Asked: goals were vague ("dormir 7 horas" as a 1-year goal); help people discover their Life Vision, break it into measurable annual/semester/quarter/month/daily goals with a clear trace, monthly and weekly checks of the route, the vision statement visible in Eu, a water/steps penalty, and a deeper initial analysis. Answers: the person chooses water or steps; 5-year vision; analysis up to 15 min.

- Discovery: 11 questions, 15-answer cap, laddering on values and self-concordance, legacy at 80, vision per area (`src/domain/discovery.ts`).
- Vision step: five screens (areas seeded from the answers → day → values → declaration → approval). Declaration stored in `life_visions.statement`.
- Goal step: seven screens; measurable first (indicator, unit, today, target), live cascade preview with quarters and the trail, optional quarter milestones written backward, motives, price, if-then, realism. Examples per area replace habits-as-goals.
- Cascade and route status: `src/domain/cascade.ts` (+ tests); readings in `goal_measurements`, monthly analysis in `monthly_reviews` (`/metas/mensal`).
- Compensation: `penalties` table (capped by CHECK), plan step "Compensação", card on Hoje, switch in Eu.
- Eu opens with the vision declaration; Metas opens with it and shows each goal's number, route and trail; Semana shows the route per goal; Hoje's line of sight now ends in the 5-year vision for that area.
- Migration `0007_cascade_penalty`. Checks: 132 unit/DB tests, 64/64 browser checks, 10/10 personas.

## 2026-12-02 — UX overhaul from research

Asked: the screens were visually polluted (Hoje, Check-in, Semana, the weekly review); act as UX/UI expert, research the best apps and what their users like and dislike, and apply it.

Done:
- Research and principles: `docs/product/UX-RESEARCH.md` (Streaks, Daylio, Finch, Productive, Habitica, Duolingo, Fabulous, Way of Life; UCL study on tracking apps; streak anxiety; progressive disclosure; Apple design tips).
- Visual system: Inter for everything read or tapped; pixel font only for titles and numbers; hairlines instead of boxes; one primary action.
- Hoje: progress ring, rows by period, one tap to complete; details, the 2-minute version and "hoje não" on demand.
- Check-in and weekly review: one question per screen, with progress and back.
- Semana: the strip selects one day; goals as compact rows; the review offered once.
- Metas: details folded.
- Foco e guarda: one mode at a time, one row per area.

Verified: 114 Vitest; e2e 53/53; personas 9/9. The tour artifact is updated with before/after.

## 2026-12-02 — App screens, portrait, installable and free to publish

Asked: upright app, the game in portrait, check-in screens, a screen to see goals, a free solution (App Store if possible), no Anthropic key.

Done:
- **Navigation:** bottom tab bar (Hoje · Semana · Metas · Mundo · Eu), described in `docs/product/APP-SCREENS.md`.
- **Check-in:** an end-of-day screen (done / 2 min / not done + reason, today and yesterday), with the reason and version stored.
- **Weekly view and review:** consistency per goal; a 3-question diagnosis with a visible, correctable hypothesis when a goal stalls.
- **Goals:** a tab with real progress (credited hours, framing switches at 50%); rewrite the vision; edit a goal.
- **Profile:** a tab with the hero, the level and the Balance Wheel chart.
- **The week rolls forward on its own** (it used to stop after the first 7 days).
- **Game:** portrait in-app mode inside the World tab (touch panning, compact HUD); only the game can be framed, and only by the app.
- **PWA:**
  - manifest (portrait, standalone) and pixel-art icons;
  - a service worker for static files only, plus an offline page;
  - install instructions in the profile tab;
  - a "turn your phone" notice in landscape.
- **Without the AI key:** the privacy copy says nothing leaves the app when no key is set.
- **Free deploy guide:** `docs/DEPLOY.md` (Vercel Hobby + Neon Free; migrations through the direct connection).
- **App Store:** US$ 99/year, no free route; Google Play US$ 25 once. Documented.

Verified: 114 Vitest tests; e2e 51/51 (incl. iPhone emulation and landscape); personas 9/9.

Next: the owner creates the Vercel and Neon accounts and deploys (docs/DEPLOY.md); then quarterly milestones and the double gate.

## 2026-11-26 — Cycle 3 (excellence) and consolidation

Done: persona walks (`e2e/personas.py`: teen with adult awareness, explorer with "não sei" and keyboard-only wheel, overloaded routine stopped early); axe-core WCAG 2 A/AA on every screen; performance budget; HSTS/COOP; help numbers checked against official sources; the game now receives the real level, XP (coins, announced once) and the real week for the horde defence (D8); fonts self-hosted (no third-party requests); e2e job in CI. Final report with deliverables B–H.

Verified: 101 Vitest tests; e2e 37/37; personas 9/9; 0 production dependency vulnerabilities.

## 2026-11-26 — Cycle 2 (independent audit) and the plan

Done: every audit finding fixed or justified (`docs/product/AUDIT-CYCLE2.md`); Life Vision, focus/guard, routine, 1-year goals with price, weekly plan and `/hoje` check-in with the XP ledger.

## 2026-11-26 — Cycle 1 (foundation)

Done:
- Next.js 16 + TypeScript (strict) at the repo root; the prototype stays in `prototype/` and is served, auth-gated, at `/jogo`.
- Domain engines in `src/domain/` (pure, tested): official 24-area taxonomy, wheel reading (C1–C14, trajectory, gap anchor), capacity and day planning, XP with weekly consistency and comeback bonus, levels and worlds with the double gate, HAPA readiness, self-concordance, viability, mechanism trials, evidence check, safety screen, Discovery flow (7 functions, ≤11 turns), onboarding order, hero validation.
- Database guarantees in PostgreSQL: no overlapping activities (GiST exclusion), append-only XP ledger (trigger), evidence quote limit, goal tree same-owner trigger, one-year goals require a price, cascade delete for every personal table.
- Own auth: scrypt hashes, opaque session tokens stored only as SHA-256, httpOnly cookie, rate limiting, generic sign-in error.
- Discovery agent: forced tool call + Zod contract; anything invalid falls back to the rules; question 1 is always built by code from the person's wheel; crisis language never becomes an insight and always shows help.
- Onboarding UI (phone-first, pixel-futuristic): agreement → name/age → hero → wheel (autosave, keyboard) → importance (≤6) → readiness → Discovery → summary → "Entrar no mundo".
- Account page: JSON export and account deletion (type APAGAR).
- D2 fixed in the prototype too: `prototype/src/onboard.js` now uses the official taxonomy; storage key bumped to `lq.onboarding.v2` so old saves with the invented areas are not misread.
- CI: `.github/workflows/ci.yml` (typecheck, lint, all tests against a Postgres 16 service, full build).

Verified: 67 Vitest tests (42 domain, 9 AI contract, auth, 11 DB integration) pass; tsc and eslint clean; `next build` OK; e2e 16/16 on a phone viewport (gating, resume, wheel-anchored Q1, crisis help, hero carried into the game, export, deletion).

Known gaps (for Cycles 2–3): no Content-Security-Policy yet; rate limiter is in memory (per instance); hero preview does not show the chosen colors; Vision, goals, routine, weekly plan, check-in and XP ledger UI are not built yet (schema and engines exist); help numbers to verify against official sources.

Next: Cycle 2 — independent audit (UX, security, privacy, code), classify by severity, fix, re-run everything.

## 2026-11-26 — Phases 1–3

- Read every project source (see `docs/product/DIAGNOSIS.md` header).
- Imported the behavioral methodology (both tabs) and the original prototype spec into `docs/methodology/`.
- Wrote the diagnosis and the plan (`docs/product/DIAGNOSIS.md`).
- Decisions: official Balance Wheel taxonomy everywhere (D2); weekly consistency replaces the daily streak multiplier (D5); own email/password auth with hashed DB sessions instead of Auth.js (architecture note in the diagnosis).
- Next: scaffold Next.js + TypeScript at the repo root, then the domain engines with tests.
