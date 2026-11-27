# Progress log (master protocol)

Persistent record so work can resume in any session. Newest entry first.

## Current state

- **Phase:** 7 — consolidation done (`docs/product/FINAL-REPORT.md`, deliverables B–H). Cycles 1–3 complete.
- **Branch:** `app-foundation` (PR #2 into `main`).
- **Next exact action:** deploy (needs the owner's Vercel and Postgres accounts), then roadmap item 2 (milestones and the double gate).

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
