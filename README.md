# Life Quest

**An AI-guided life-planning app where a pixel-art character only moves forward when your real life does.**

Senior project for **CSE 499** at **Brigham Young University–Idaho**.

> **Status:** Prototype stage. The interactive prototype (onboarding, hero creator, Balance Wheel, two game scenarios) is in [`prototype/`](prototype/); the production app will be built during the semester.

---

## The problem

Most productivity apps answer small questions: *what is on my to-do list, did I keep my streak, what is on my calendar.* None of them answers the bigger one:

> **Where am I going, and what should I do today to get there?**

Life Quest is for people who feel lost or stuck. Some don't know which direction to take; others know, but can't turn it into a routine that fits their actual life. It also tackles a quieter problem: people can be improving without *feeling* it. "You completed 72 tasks" doesn't feel like a journey. "The fog lifted and you reached the fourth checkpoint" does.

## How it works

Life Quest follows one causal chain, and it never runs backwards:

```mermaid
flowchart LR
    A[Real life] --> B[Balance Wheel]
    B --> C[Life Vision]
    C --> D[Goals<br/>10 · 5 · 3 · 1 years]
    D --> E[Weekly activities]
    E --> F[XP & levels]
    F --> G[Character & worlds]
```

**The game never moves unless life moves.**

| Step | What the user does | What they get |
|---|---|---|
| 1. Character | Customizes a pixel-art avatar | Their stand-in for the journey |
| 2. Balance Wheel | Rates 24 areas of life from 0 to 10 | An honest snapshot in two minutes |
| 3. Real routine | Enters sleep, work, study, commute, caregiving, stress | Real available time, calculated |
| 4. Discovery | Answers seven questions anchored on their own scores | Insights backed by their own words |
| 5. Focus & guard line | Picks up to 3 focus areas and up to 3 areas they won't sacrifice | Priorities with boundaries |
| 6. Life Vision | Reviews a narrative built from their answers | A direction, in their language |
| 7. Goals with a price | Accepts or rejects the cost of each goal | Goals they have consciously signed |
| 8. Weekly plan | Receives activities placed in free time slots | A plan that fits, with no overlaps |

## Core principles

- **The AI proposes, the code decides.** Time capacity, XP, levels, world unlocks and overlap checks are pure, unit-tested functions. None of those values come from model output, so the app can't hand out fake progress or build an impossible schedule.
- **No insight without evidence.** Every signal the AI extracts must carry a literal quote from the user (15 words max), or it is discarded before it is saved.
- **Every goal has a price.** Each 1-year goal states which areas of life it puts pressure on and what the user would give up. No plan is generated until the user accepts the price or asks for another route.
- **The guard line is protected.** The planner must include an activity for each area the user refuses to sacrifice, and the code verifies it.
- **Stagnation is a mirror, not a punishment.** After days without action, the character sits down and the world fades to gray. Nothing is ever lost.
- **Personal development, not therapy.** Life Quest doesn't diagnose. When a conversation enters clinical territory, it points people to professional help.

## Features

- **Balance Wheel** — four axes (Health, Relationships, Personal Growth, Professional Growth), eleven dimensions, 24 areas, rated by tapping an interactive wheel.
- **Seven-question AI discovery** — visible progress counter, at most one follow-up per step, hard cap of 11 turns.
- **Life Vision** — a short narrative plus one sentence per axis, written in the second person from the user's own words.
- **Chained goals** — 10 → 5 → 3 → 1 years, each with milestones, a definition of done and a declared cost.
- **Realistic weekly planner** — only half of free time is ever allocated, scaled down by stress level; activities that don't fit go back to the user as a decision instead of being squeezed in.
- **Pixel-art game layer** — customizable chibi character and top-down worlds drawn entirely in code with Canvas 2D; gear unlocks with levels; fog recedes as real progress happens.
- **Fair progression** — XP only from activities tied to a goal, daily cap, diminishing returns; worlds unlock only with level **and** real-life milestones.

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| Framework | Next.js + TypeScript (React) | UI and server in one codebase |
| Database | PostgreSQL | A GiST exclusion constraint makes overlapping activities impossible to save |
| ORM | Drizzle | Typed queries and migrations that can express that constraint |
| Validation | Zod | One schema contract shared by AI output, database and UI |
| AI | Anthropic Claude API | Five agents (Discovery, Vision Builder, Goals, Planner, Reviewer) with structured JSON output, called through a server-side proxy |
| Graphics | HTML5 Canvas 2D | All pixel art drawn in code: no game engine, no external assets |
| Auth | Auth.js | Accounts and sessions |
| Testing | Vitest | Unit tests for the deterministic engines |
| Hosting | Vercel + managed Postgres (Neon or Supabase) | Simple deploys for a student team |

## Semester scope

**Must ship (MVP)**

- [ ] Accounts and persistent storage
- [ ] Full flow from Balance Wheel to weekly plan
- [ ] Daily loop with XP, levels and one complete world
- [ ] Stagnation states
- [ ] Usability test with 3–5 real users

**Stretch goals**

- [ ] Five worlds with unique maps
- [ ] Badges
- [ ] Routines that vary by weekday
- [ ] Weekly AI review
- [ ] Installable mobile version (PWA)

## Project structure

```
docs/        Project proposal and design documentation
prototype/   Interactive browser prototype: onboarding, hero, Zombie City and the Ruins
```

The production application code will be added once the Next.js project is scaffolded.

## Getting started

To run the prototype, see [`prototype/README.md`](prototype/README.md). Setup instructions for the production app will be added with its first commit.

## Team

| Name | Role |
|---|---|
| Guilherme Prates | Team lead and developer — full-stack implementation, AI integration, game layer |
| Christian Andre Martinez | Reviewer and evaluator — reviews features, mechanics and design against the project goals |

**Weekly meeting:** Wednesdays, 9 PM Brasília time (UTC−3) · 5 PM MST · 7 PM EST

## License

This repository does not include an open-source license yet. All rights reserved.
