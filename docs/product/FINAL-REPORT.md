# Life Quest — consolidation report (master protocol, Phase 7)

Date: 2026-11-26 · Branch: `app-foundation` (PR into `main`) · Repository: private (licensed art).

Deliverable A (diagnosis) is `docs/product/DIAGNOSIS.md`. The Cycle 2 audit with every finding and its disposition is `docs/product/AUDIT-CYCLE2.md`. The persistent log is `docs/PROGRESS.md`. This document holds deliverables B–H.

---

## B. Final vision of the product

Life Quest takes a person from "não sei para onde estou indo" to "sei o que fazer hoje", and makes that progress felt in a pixel-art world that only moves when real life moves.

The causal chain is never reversed:

> real life → Balance Wheel → Discovery (her own words) → Life Vision → focus and guard line → 1-year goals with a declared price → a week that fits her real time → today's steps → XP → hero and world

The rule that holds it together: **the AI proposes, the code decides, the database enforces.** The AI never invents insights (every one is a literal quote of ≤ 15 words), the code never plans more than half of the free time (scaled by stress), and the database refuses what must never happen (overlapping activities, edited XP, another person's data, a crisis sentence stored as an insight).

## C. Functional inventory (what exists and works today)

| Area | What the person can do | Where it is enforced |
|---|---|---|
| Account | Create an account, sign in and out, export everything (JSON), delete everything | scrypt hashes; hashed session tokens; shared rate limiter; cascade delete; complete export |
| Agreement and profile | Read the agreement (names the AI provider), give name and age; under 18 confirms a responsible adult knows | server validation in `saveProfile` |
| Hero | Choose model, hair, beard, skin, hair, eye and signature colours | `validateHero`; auth-gated art |
| Balance Wheel | Rate 24 areas (4 axes, 11 dimensions) by tap or keyboard; autosave; resume | DB checks (range, no blanks when complete, one row until confirmed) |
| Importance and readiness | Mark up to 6 areas that matter most; choose a readiness state (HAPA) | `validateImportance`, readiness enum |
| Discovery | Up to 11 turns across 7 methodological functions; Q1 is built from her own numbers; "não sei" is valid; can stop after 3 | `nextAction`, Zod contract, rules fallback without API key |
| Safety | Distress → support message; crisis → CVV 188 / SAMU 192 / 988, questions and game paused until she chooses to continue | accent-free screen + model flag (stricter wins); pause stored in `safety_events`; crisis text never stored |
| Life Vision | Portrait, identity per axis, 3 values, optional feared self; approved only at ≥ 5/7 recognition and plausibility; versions kept | `validateVision`; DB checks |
| Focus and guard line | 1–3 focus areas, 1–3 guard areas, never both | `validateFocusGuard` |
| Routine and capacity | Sleep, work, study, commute, care, stress → daily ceiling (≤ 50% of free time × stress factor); zero-capacity routines stopped with a way out | `capacity`, `validateRoutine` |
| 1-year goals | Title, done criterion, 4 motives (self-concordance), price and pressured axes, decision (accept / another route), obstacle and if-then plan, realism check (V) | `validateGoal`, `goalViability`, `goalsReady` |
| Week | Activities with anchor and 2-minute version, days and period; scheduler places them; plan confirmed only if every guard is protected and nothing is left out | `checkWeek`, `planDay`, GiST no-overlap |
| Today | Today's steps with the line to the goal and value; done / 2-minute version / not today; XP; comeback bonus; weekly consistency; one-sentence reflection | row lock + one XP row per instance; append-only ledger; daily cap and decay |
| World | The game opens with her hero and real level; coins come from real XP; the week's defence against the horde is her real week (planned vs done); what life earned since the last visit is announced once | DB marker moved in a transaction |

## D. Final architecture

```
Browser (phone-first)                          Server (Next.js 16, Node)                    PostgreSQL 16
───────────────────────                        ─────────────────────────                    ─────────────
/  /entrar  /criar-conta  /ajuda    ──RSC──▶   src/app/** pages (per-request CSP nonce)     users, sessions, profiles, heroes
/jornada  (onboarding steps)        ──action▶  src/app/actions.ts         ──▶ src/db/repo.ts  wheel_assessments, importance_marks
/plano    (vision → week)           ──action▶  src/app/plano/actions.ts   ──▶ plan-repo.ts    discovery_sessions/turns, insights
/hoje     (check-in)                           src/domain/*  (pure rules, 100% unit tested)   safety_events, life_visions, focus_guard
/conta    (export, delete)                     src/ai/*      (Zod contract, rules fallback)   routines, goals, activities,
/jogo     (game, gated)             ◀─HTML──   src/app/jogo/route.ts (hash CSP, LQ_LIFE)     activity_instances (GiST), xp_ledger
/arte/heroi/[id] (gated PNGs)                  src/proxy.ts (CSP), src/auth/* (scrypt)       (append-only trigger), checkins,
                                                                                            rate_limits; same-owner triggers
                                               Anthropic API (optional; without a key the Discovery runs on the rules)
```

- **Layers.** `src/domain` has no I/O and holds every rule; `src/db` is the only place that talks SQL and every function is scoped by the session's user id; server actions validate with the same domain functions before writing; the database repeats the critical invariants as constraints and triggers.
- **Security.** Own auth (OWASP scrypt parameters, at most 2 hashes in parallel), opaque 256-bit tokens stored as SHA-256, httpOnly SameSite=Lax Secure cookie, layered DB-backed rate limits, CSP with nonces (`strict-dynamic`, no inline or eval scripts) and hash-based CSP for the game, self-hosted fonts (no third-party request at all), HSTS, COOP, frame-ancestors none, no open redirects, CSRF covered by Next's origin check.
- **Privacy.** Data export and deletion in the product; crisis text never stored; limiter keys hashed; the AI provider named in the agreement; game copy cleared from the browser on sign-out.
- **Delivery.** GitHub Actions: typecheck, lint, 101 Vitest tests against Postgres, production build, then two browser walks (onboarding → plan → check-in → game; personas) with accessibility, CSP and performance checks.

## E. Three-cycle log

| Cycle | Goal | What was done | Evidence |
|---|---|---|---|
| 1 — Foundation | Turn the prototype into a product with guarantees | Next.js + TS + Postgres; domain engines; DB guarantees; own auth; Discovery agent; onboarding UI; export/delete; official taxonomy in the prototype (D2); CSP; CI | 67 tests; e2e 18/18; CI green |
| 2 — Independent audit | A reviewer who did not write the code tries to break it | 1 critical, 2 high, 9 medium, 7 low → all fixed or justified; plus the full plan (vision → week) and the daily check-in | `AUDIT-CYCLE2.md`; 100 tests; e2e 31/31 |
| 3 — Excellence | Personas, security, performance, edge cases, accessibility | Persona walks (teen, explorer with no clarity, overloaded routine); axe-core WCAG 2 AA on every screen; performance budget; HSTS/COOP; zero-capacity routine; help numbers checked against official sources; game coupled to real XP and the real week (D8); fonts self-hosted after CI caught a CSP block on Google Fonts; e2e in CI | e2e 37/37, personas 9/9, 101 tests, 0 production dependency vulnerabilities |

## F. Quality report

| Dimension | Result | How it was measured |
|---|---|---|
| Correctness | 101 automated tests pass (domain rules mirror the acceptance criteria; AI contract with fake providers; auth; 21 DB integration tests incl. concurrency) | `npm test` (CI and local) |
| End-to-end | 37/37 checks on a 390 × 844 phone viewport; 9/9 persona checks | `e2e/onboarding.py`, `e2e/personas.py` (CI job `e2e`) |
| Security | Every action and route requires the session; no client-supplied ids trusted; path-traversal refused; CSP with zero violations and zero requests to third parties across the whole walk; rate limits shared across instances | audit + e2e CSP listener + curl header checks |
| Safety | 12 crisis phrasings and 5 must-not-match phrases tested; crisis pauses questions and game; crisis text never stored | unit + e2e |
| Accessibility | 0 serious/critical WCAG 2 A/AA issues on every screen (axe-core); keyboard-only wheel | e2e axe pass; persona "Bruno" |
| Performance | Landing: under 0.4 s load locally, 137 KB of script | e2e performance check |
| Dependencies | 0 vulnerabilities in production dependencies; 4 moderate in a dev-only tool (`drizzle-kit` → old esbuild dev server, never run in production) | `npm audit` |

Known limits, stated plainly:
- The game is still the prototype: its own state (inventory, coins spent) is not saved between visits; the real level, XP-derived coins and the real week come from the server.
- The Discovery uses the model only with `ANTHROPIC_API_KEY`; without it, the rules ask the scripted questions (all flows still work).
- Not deployed yet: deployment needs the owner's Vercel and database accounts.

## G. Roadmap (next, in order of value to the CORE)

1. **Deploy** (Vercel + managed Postgres with `btree_gist`), set `ANTHROPIC_API_KEY`, invite Christian to the repo.
2. **Milestones and the double gate**: quarterly milestones per goal, so worlds unlock by level *and* milestones (the engine exists: `position`).
3. **Weekly review** (Sunday): consistency, what fit and what didn't, the three-failures rule, one adjustment; then monthly and quarterly reviews with a new wheel and trajectory (`trajectory` exists).
4. **Goals of 10/5/3 years** above the 1-year goals, with the same price rule.
5. **Barrier detection (B1–B12) and mechanism trials (M01–M24)** with the +15 pp rule (`evaluateTrial` exists).
6. **Stagnation as a mirror** (3/5/14 days; `stagnation` exists) and readiness-driven pacing.
7. **Game persistence** (inventory and world state saved per person) and more world events tied to real milestones.
8. **PWA install**; notifications only within the methodology's limits (never after 22 h, never engagement-driven).

## H. Conclusion declaration

The product's CORE is implemented end to end and protected: a person can create an account, go through the methodology's onboarding, receive questions anchored in her own wheel, write her Life Vision, choose focus and guard line, set 1-year goals that declare their price, get a week that fits her real time, check in today, earn XP that cannot be faked or duplicated, and see her hero and level in the world. Safety and privacy are enforced in code and database, and every claim in this report is backed by an automated check that runs in CI.

It is **not** declared finished as a whole: the roadmap items above (deploy, milestones, reviews, long-horizon goals, barriers and trials, game persistence) are real, planned work, not polish. What exists is a complete and tested first version of the core loop, ready to deploy and to be used by real people.
