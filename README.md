# Life Quest

**A life-planning app where a pixel-art hero only moves forward when your real life does.**

Senior project for **CSE 499** at **Brigham Young University–Idaho**.

| | |
|---|---|
| **Live app** | **https://life-quest-peach-three.vercel.app** (install it on a phone: Safari → Share → *Add to Home Screen*; Chrome → *Install app*) |
| **Test account** | The credentials are in the Project Submission Worksheet. You can also create your own account on the sign-up page, at no cost. |
| **Language** | The interface is in Brazilian Portuguese; the demo account's data is in English. |
| **Status** | Core loop complete, deployed and tested in CI. |

---

## The problem

Most productivity apps answer small questions: *what is on my to-do list, did I keep my streak, what is on my calendar.* None of them answers the bigger one:

> **Where am I going, and what should I do today to get there?**

Life Quest is for people who feel lost or stuck. Some don't know which direction to take; others know, but can't turn it into a routine that fits their actual life. It also tackles a quieter problem: people can improve without *feeling* it. A hero that survives the week because you kept your plan makes progress visible.

## How it works

Life Quest follows one causal chain, and it never runs backwards:

```mermaid
flowchart LR
    A[Real life] --> B[Balance Wheel]
    B --> C[Discovery]
    C --> D[Life Vision]
    D --> E[Goals<br/>5 · 3 · 1 years]
    E --> F[Week and today]
    F --> G[XP, level and hero]
    G --> H[World]
```

**The rule: the app proposes, the code decides, the database enforces.** Free time, XP, levels and overlaps are computed by tested code, and the database refuses what must never happen (overlapping activities, edited XP, another person's data).

## Features

| Area | What the person can do |
|---|---|
| **Account** | Create an account, sign in and out, export all data (JSON) and delete the account |
| **First access** | Profile (name and age), guided Life Vision, hero creator (model, hair, beard, skin, eyes, signature colour) |
| **Balance Wheel** | Rate 24 areas of life (4 axes, 11 dimensions) by tap or keyboard, with autosave |
| **Discovery** | Questions built from the person's own scores; every insight must quote her own words (≤ 15 words); crisis language pauses the questions and shows help lines |
| **Life Vision** | Five short steps ending in a one-sentence declaration; versions are kept |
| **Focus and guard line** | Up to 3 areas to focus on and up to 3 areas never to sacrifice |
| **Goals** | 5-, 3- and 1-year horizons; each 1-year goal has an indicator or 4 quarterly milestones, a declared price and an if-then plan; the year is split into semester, quarters and months |
| **Week** | Activities placed only in real free time (at most 50% of it, scaled by stress), never overlapping; every guard area protected |
| **Today** | Daily actions, micro-goals and tasks; check-in with *done / 2-minute version / not today* |
| **Reviews** | Weekly review with a visible hypothesis the person confirms; monthly analysis that ends in a decision per goal (keep / adjust / park) |
| **Goal ladder** | XP for the week, month, quarter and year goals, paid once per period; forgiving returns after an absence |
| **World** | Portrait isometric game: the hero arrives through a portal, the kingdom has a port, forge, shops, farms, goblin villages and an Arcane Academy; the weekly defence uses the person's real week |
| **Installable app** | PWA: portrait, full screen, offline page, optional notifications |

The Discovery can use the Anthropic Claude API, but it is **turned off by design** in the deployed app: without `ANTHROPIC_API_KEY` the questions follow the app's own rules, and nothing the person writes leaves the app.

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router) + React 19 + TypeScript (strict) |
| Database | PostgreSQL 16+ (`btree_gist`, `citext`), GiST exclusion constraint for overlaps, append-only XP ledger trigger |
| ORM / migrations | Drizzle ORM; SQL migrations in `drizzle/` |
| Validation | Zod, one contract shared by AI output, server actions and the database |
| Auth | Own email + password auth: scrypt hashes, opaque session tokens stored as SHA-256, database-backed rate limits |
| Security | Content-Security-Policy with nonces, HSTS, COOP, self-hosted fonts (no third-party requests) |
| Game | Canvas 2D isometric renderer (`prototype/`), bundled at build time and served at `/jogo` |
| Tests | Vitest (domain, AI contract, auth, database), Playwright end-to-end and persona walks with axe-core accessibility checks |
| CI / hosting | GitHub Actions; Vercel (Hobby) + Neon (Free) |

## Run it locally

**Requirements:** Node.js 22, PostgreSQL 16 or newer, Python 3.12 (only for the end-to-end walks).

```bash
git clone https://github.com/guilhermeprates2258/life-quest.git
cd life-quest
npm ci

# 1. Create a database
createdb lifequest

# 2. Environment (.env.local)
cat > .env.local <<'EOF'
DATABASE_URL=postgres://USER:PASSWORD@localhost:5432/lifequest
LQ_INSECURE_COOKIE=1        # only for local http; never in production
EOF

# 3. Apply the migrations
DATABASE_URL=postgres://USER:PASSWORD@localhost:5432/lifequest npm run db:migrate

# 4. Build the game bundle and start the app
npm run build:game
npm run dev                 # http://localhost:3000
```

Open http://localhost:3000, create an account and follow the first access.

### Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | yes | PostgreSQL connection (on Neon: the *pooled* string) |
| `DATABASE_URL_UNPOOLED` | on Vercel | Direct connection used by the migrations |
| `LQ_INSECURE_COOKIE` | local only | Allows the session cookie over plain http |
| `CRON_SECRET` | optional | Protects the daily notification cron (`/api/cron/notificar`) |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` | optional | Turns on the AI Discovery; left unset in production |

Web Push keys are generated on first use and stored in the database; nothing needs to be pasted.

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Builds the game bundle and the app |
| `npm start` | Runs the production build |
| `npm run db:migrate` | Applies the SQL migrations |
| `npm test` | All Vitest tests (database tests need `TEST_DATABASE_URL`) |
| `npm run typecheck` / `npm run lint` | TypeScript and ESLint |
| `python e2e/onboarding.py e2e/out` | End-to-end walk on a phone viewport (app running on port 3000) |
| `python e2e/personas.py` | Persona walks |

## Deploy

The live app runs on **Vercel (Hobby) + Neon (Free)** at no cost. Build command: `npm run vercel-build` (migrations, game bundle, app). Every push to `main` is published automatically. Step-by-step guide (Portuguese): [`docs/DEPLOY.md`](docs/DEPLOY.md).

## Project structure

```
src/
  app/        Pages and server actions (onboarding /jornada, plan /plano, tabs Hoje, Semana, Metas, Mundo, Eu)
  domain/     Pure business rules with unit tests (capacity, plan, cascade, ladder, review, safety, wheel…)
  db/         Schema, repositories (every query scoped to the signed-in user) and database tests
  ai/         Discovery agent contract (Zod) and rules fallback
  auth/       Password hashing, sessions, rate limits
  security/   Content-Security-Policy
  server/     Web Push
drizzle/      SQL migrations
prototype/    Game source (isometric world) and the original interactive prototype
e2e/          Playwright walks (onboarding, personas)
docs/         Deploy guide, progress log, methodology and product documents
```

Key documents: [`docs/product/FINAL-REPORT.md`](docs/product/FINAL-REPORT.md) (architecture and quality report), [`docs/product/DECISIONS.md`](docs/product/DECISIONS.md) (product decisions and their evidence), [`docs/product/UX-RESEARCH.md`](docs/product/UX-RESEARCH.md), [`docs/methodology/`](docs/methodology/), [`docs/PROGRESS.md`](docs/PROGRESS.md).

## Known limits

- The pilot with real users waits on a privacy review (LGPD, users aged 13–17), a professional review of the crisis protocol and an ethics check with BYU-Idaho.
- Publishing to the App Store or Google Play is possible with Capacitor but not done (store fees).

## Team

| Name | Role |
|---|---|
| Guilherme Prates Batista | Team lead and developer: full-stack implementation, methodology, game layer |
| Christian Andre Martinez | Reviewer and evaluator: reviews features, mechanics and design against the project goals |

## License and art

Code: all rights reserved. Pixel art comes from licensed asset packs, used for this non-commercial academic project; it may not be reused outside it.
