# Life Quest — Product diagnosis and evolution plan

*Phase 1–3 of the master protocol. Written 2026-11-26 after reading: the proposal, the project plan (R1–R8, Sprints 1–4), the behavioral methodology (both tabs, Nov 20), the original prototype specification, the explanation of the first prototype, the lab page, the isometric game prototype (`prototype/`) and the project memory.*

## 1. The CORE (non-negotiable)

| Element | Statement |
|---|---|
| Purpose | Take a person from "I don't know where I'm going" to "I know what to do today", and make that progress *felt*. |
| Problem | People who are lost or stuck: no direction, or direction without a routine that fits real life; and progress that doesn't feel like a journey. |
| Causal chain | Real life → Balance Wheel → Life Vision → goals (10/5/3/1) → weekly activities → XP → hero → worlds. Never reversed. |
| Identity | A life-direction app with a living pixel-art survival world, **not** a habit tracker, to-do list or dashboard. |
| Experience principles | The AI asks and proposes, the person decides. No insight without the person's own words (≤ 15-word quote). Every 1-year goal declares its price. The guard line is protected by code. The plan fits real time (≤ 50% of free time, scaled by stress). Stagnation is a mirror, not a punishment; nothing is ever lost. Personal development, not therapy. |
| Differentiators | (1) Goals with a declared price + guard line. (2) Evidence-quoted AI. (3) Capacity-bounded planning that hands back decisions. (4) A world that moves only when life moves. (5) A behavioral methodology grounded in meta-analyses (states, not types). |

## 2. What exists today (real state, verified)

| Asset | State | Notes |
|---|---|---|
| Proposal, project plan, methodology | Written | Methodology (Nov 20) supersedes the plan's Discovery and adds importance pass, readiness, motives, if-then, weekly consistency. |
| First prototype (React single file) | Not in the repo | Its rules survive in `docs/methodology/original-prototype-spec.pt.md` and in the lab page. |
| Game prototype (`prototype/`) | Working, private | Isometric renderer, Zombie City, the Ruins, hero, inventory, shop, war, onboarding screens. Plain JS globals, ~700 KB embedded art. |
| Production app (Next.js, DB, auth, AI) | **Does not exist** | Sprint 1 milestone not started. |
| Tests | Only visual/Playwright scripts | No unit tests of any engine; CI absent. |

## 3. What was right

- The causal chain and the "AI proposes, code decides, database enforces" rule.
- The price/guard-line mechanic: the clearest differentiator; nothing on the market does it.
- The methodology: states not types, autonomy, weekly consistency instead of streaks, comeback bonus. It is unusually well grounded.
- The art direction (isometric, licensed packs adapted) and the world-as-mirror metaphor.

## 4. What is wrong or missing

| # | Finding | Severity | Decision |
|---|---|---|---|
| D1 | No production code: accounts, database, AI gateway, engines, tests. The project is 100% prototype. | Critical | Build the foundation now (Cycle 1). |
| D2 | The onboarding I built on Nov 20 uses an **invented** list of 24 areas instead of the Balance Wheel taxonomy (4 axes, 11 dimensions, 24 micros) the whole system is keyed on. | High | Use the official taxonomy everywhere; fix the prototype too. |
| D3 | Prototype onboarding misses the methodology's MVP pieces: initial agreement, importance pass, readiness, the 7 Discovery *functions*. | High | Implement in the app's onboarding. |
| D4 | Engines exist only as untested JS in a lab page. | High | Port to TypeScript pure functions with unit tests mirroring the acceptance criteria. |
| D5 | Daily streak multiplier (`1 + min(streak,10)×0.02`) contradicts the methodology (weekly consistency, no punitive streaks). | Medium | Replace by weekly consistency multiplier + camp day + comeback bonus. |
| D6 | Prototype stores everything in `localStorage`; no privacy controls, no deletion. | High (for launch) | Server persistence, per-user access, delete-my-data. |
| D7 | The clinical boundary is specified but not implemented anywhere. | High (safety) | Safety screen in the AI gateway + UI route (CVV 188 in Brazil). |
| D8 | Game ↔ life coupling is simulated (sliders "8 of 10"). | Medium | Drive the world from real check-ins once the loop exists (Cycle 1 provides the data contract). |
| D9 | Licensed art inside the repo; Vercel static files would be publicly downloadable. | Medium (legal) | Keep repo private; serve the game bundle only to signed-in users. |
| D10 | No CI, no lint/typecheck, no deploy. | Medium | GitHub Actions: typecheck, lint, unit + DB tests. |

## 5. Opportunities (evaluated against the CORE)

| Opportunity | Class | Why |
|---|---|---|
| "How Life Quest understands you" screen (profile layers, editable) | High priority | Autonomy + transparency; cheap once data exists. |
| Line of sight (task → milestone % → goal → vision sentence) | Essential | The founder's own stated problem: today's step feels disconnected from the destination. |
| Viability V with the person's real overrun factor | Essential | Turns "realistic plan" into a number the person can act on. |
| Mechanism trials (personal 2–3 week experiments) | Innovative | The megastudy shows no fixed answer works; learning per person is a real edge. Extension. |
| Accountability partner who sees chosen progress only | Future | Evidence is good (Koestner) but adds social/privacy scope. |
| Push notifications | Future, with care | Methodology forbids engagement-driven notifications and anything after 22h. |
| PWA install | Complementary | Phone-first audience; low cost after the app exists. |

Discarded: leaderboards and comparison with others (forbidden by the methodology), daily streak counters, loss-aversion countdowns.

## 6. Target architecture

Single Next.js (App Router) + TypeScript codebase at the repository root; the game prototype stays in `prototype/` until it is ported.

```
src/
  domain/      pure, tested rules: taxonomy, wheel analytics, capacity, scheduler,
               guard line, XP, levels, worlds, stagnation, consistency, motives,
               viability, evidence filter, safety screen, onboarding state machine
  db/          Drizzle schema, SQL migrations (btree_gist exclusion), data access
               that always filters by the signed-in user
  auth/        email + password (scrypt), opaque session tokens (hashed in DB),
               httpOnly SameSite=Lax cookies
  ai/          gateway: agent prompts, Zod contracts, evidence + safety filters,
               Anthropic provider and a deterministic offline provider
  app/         routes: landing, sign up/in, onboarding steps, home, privacy
```

Authentication note: the plan named Auth.js. Auth.js v5 is still in beta, its email sign-in needs an external mail service, and its credentials provider cannot use database sessions. A small, audited email/password module with hashed opaque sessions in Postgres meets R1 with fewer moving parts. Swapping to Auth.js later only touches `src/auth/`.

## 7. Execution order

1. Cycle 1 — Foundation: scaffold, CI, domain engines + tests, database + migrations + integration tests, auth, onboarding (agreement → name/age → hero → Balance Wheel → importance → readiness → Discovery) persisted with resume, AI gateway with Discovery agent, safety route, delete-my-data.
2. Cycle 2 — Independent audit of the whole product; fix by severity; re-run everything.
3. Cycle 3 — Persona walkthroughs (beginner, impatient, error-prone, daily user, expert, security auditor, maintainer, CEO), performance and failure cases; final improvements.
4. Consolidation — deliverables A–H in `docs/product/`.
