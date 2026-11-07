# Project Proposal — Life Quest

CSE 499 Senior Project · Brigham Young University–Idaho

**Project Name:** Life Quest
**Project Proposed by:** Guilherme Prates
**Team Members:** Guilherme Prates (team lead), Christian Andre Martinez
**Synchronous meeting time:** Wednesdays, 9 PM Brasília (UTC−3) · 5 PM MST · 7 PM EST
*An AI-guided life-planning app where a pixel-art character only moves forward when your real life does.*

**Purpose**
Most productivity apps answer small questions: what is on my to-do list, did I keep my streak, what is on my calendar. None of them answers the bigger one: **where am I going, and what should I do today to get there?**

Life Quest is for people who feel lost or stuck. Some don't know which direction to take; others know, but can't turn it into a routine that fits their actual life. It also tackles a quieter problem: people can be improving without feeling it. "You completed 72 tasks" doesn't feel like a journey. "The fog lifted and you reached the fourth checkpoint" does.

Life Quest takes a user from a two-minute self-assessment to a personal life vision, chained goals (10, 5, 3 and 1 year), and a weekly plan that actually fits their schedule — and shows that progress through a pixel-art character crossing five worlds. One rule holds it together: **the game never moves unless life moves.**

Boundary: Life Quest is a personal development tool, not therapy. It doesn't diagnose, and it points people to professional help when a conversation enters clinical territory.

**Features**
1. **Balance Wheel self-assessment.** The user rates 24 slices of life across four axes — Health, Relationships, Personal Growth and Professional Growth — by tapping a wheel. It takes two minutes and replaces a long interview.
2. **Seven-question AI discovery.** Each question is anchored on the user's own scores: "You gave Rest a 3 and Deliverables an 8 — what's holding up that gap?" Visible counter, at most one follow-up per step, hard cap of 11 turns.
3. **No insight without evidence.** Every fact the AI extracts must carry a literal quote from the user (15 words max) or the code discards it. The AI can't invent things about someone's life, and the feedback quotes the user instead of sounding like a generic coach.
4. **Life Vision.** A short narrative plus one sentence per axis, built from the user's own words. The AI asks; the user decides.
5. **Goals with a declared price.** Every 1-year goal shows which areas of life it puts pressure on and what the user would give up. No plan is generated until the user answers "I accept this price" or "show me another route." The user also marks up to three areas they refuse to sacrifice — the guard line. The planner must protect each one, and the code verifies it.
6. **A weekly plan that fits real life.** Available time is calculated from sleep, work, study, commute, caregiving and stress level; only half of free time is ever allocated. Activities are placed in free windows with zero overlap. What doesn't fit isn't squeezed in — it goes back to the user as a decision.
7. **Pixel-art game layer.** A customizable chibi character and top-down worlds, drawn entirely in code. XP comes only from activities tied to a goal, with a daily cap and diminishing returns. Levels unlock gear; worlds unlock only with level **and** real-life milestones. Fog recedes as real progress happens.
8. **Stagnation as a mirror, not a punishment.** After a few days without action, the character sits down and the world fades to gray. Nothing is ever lost.

**Design principle: the AI proposes, the code decides.** Time capacity, XP, levels, world unlocks and overlap checks are pure, unit-tested functions. None of those values come from model output, so the app can't hand out fake progress or build an impossible schedule.

**Where It Stands Today**
This project isn't starting from zero. A working prototype already covers the full eight-step flow, five AI agents with validated JSON output, unit-tested scheduling and XP engines, the pixel-art character and world, and a visual test page. The architecture, data model and life-area taxonomy are documented.

The semester goal is to turn that prototype into a real, deployed, multi-user product — and to find out, with real people, whether it works.

- **Must ship (MVP):** accounts and a real database; the full flow from Balance Wheel to weekly plan; the daily loop with XP, levels and one complete world; stagnation states; a usability test with 3–5 real users.
- **Stretch goals:** five worlds with unique maps, badges, routines that vary by weekday, a weekly AI review, and an installable mobile version (PWA).

**Technology**
- **Next.js + TypeScript (React)** — UI and server in one codebase.
- **PostgreSQL** — a GiST exclusion constraint makes overlapping activities impossible to save, enforced by the database and not just the UI.
- **Drizzle ORM** — typed queries and migrations, including that constraint.
- **Zod** — one schema contract shared by AI output, database and UI.
- **Anthropic Claude API** — five agents (Discovery, Vision Builder, Goals, Planner, Reviewer) with structured JSON output, called through a server-side proxy so the API key never reaches the browser.
- **HTML5 Canvas 2D** — all pixel art drawn in code: no game engine, no external assets.
- **Auth.js** for authentication and **Vitest** for unit tests of the deterministic engines.
- **GitHub** (repository, pull requests, project board) and deployment on **Vercel** with a managed Postgres (Neon or Supabase).

**Learning Goals**
- Ship real AI in production: structured output, schema validation, anti-hallucination rules and prompt design.
- Design a database with real constraints: range types, exclusion constraints and an immutable XP ledger.
- Build a game-like interface from scratch with Canvas pixel art.
- Leave with a portfolio project that has a clear point of view — not another to-do app.

**Team roles**
- **Guilherme Prates — Team lead and developer:** full-stack implementation, AI integration, game layer and project management.
- **Christian Andre Martinez — Reviewer and evaluator:** reviews features, mechanics and design, evaluates the product against the project goals, and gives feedback before each milestone.
