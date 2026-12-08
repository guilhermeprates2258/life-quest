# Decision log

Newest first. Each entry: the problem, the decision, the evidence class and how we will know it worked.
Evidence classes: **E1** consolidated (meta-analyses, large trials) · **E2** promising, limited · **E3** practice
derived from a theory · **H** design hypothesis to test with users · **S** strategic decision.

The full diagnosis and evolution plan (Portuguese, for the owner) lives in the Claude Doc
"Life Quest — diagnóstico e evolução do produto" (2026-12-03).

## 2026-12-07 (c) — The goal ladder: gamification tied to real progress

State before: the (b) changes on branch `ux-mobile-acoes-diarias` (not committed). The owner's request is registered
verbatim in `registro/2026-12-07 — pedido do dono, parte 2 (trabalho noturno, metas, gamificação).md`. Every value
below (percentages, XP amounts) is a **design hypothesis calibrated by simulation, not by users**
(`npx tsx scripts/simulate-gamification.ts`, 7 synthetic profiles × 52 weeks; synthetic data, not real people).

| # | Problem | Decision | Class | How we will know |
|---|---|---|---|---|
| D18 | XP rewarded only ticking sessions; a year of 100% ticks without the goal moving paid the same as real progress (simulation: 0% of XP came from progress). | **Goal ladder** year → month → week → today, each rung pays once (unique ledger indexes on `goal_id` + `period`, migration 0011, additive): week goal met (≥ 70% of the sessions planned for that goal; excused skips do not count; a 2-minute version counts half) **+40**; monthly self-assessment **+50** and **+60** per goal whose reading got closer than last month; quarter point or milestone (only once its quarter is open) **+250**; goal reached **+800**. The daily XP cap (180) is now shared by sessions and daily actions. | Proximal sub-goals E1 (Bandura & Schunk 1981; Harkin 2016 monitoring); the values are H | Simulation: 25–36% of XP now comes from progress; "Só o mínimo" meets 0 week goals (was rewarded before). With users: correlation between ladder XP and readings; retention. |
| D19 | No place to register a new goal after the first plan. | **Metas → + Nova meta** (`/metas/nova`): the 24 wheel areas grouped by axis, each with an everyday hint and its wheel score; areas that cannot take a goal say why (already has one, parked goal, only guard area, 3 active goals). The goal form is the same as in the plan; the area enters the focus (at most 3), or takes the place of a parked goal's area. After saving, the person is led to create a daily action and to plan the week. | S; limit of 3 focus areas keeps the earlier rule (H) | Goals created after onboarding; share of new goals with a daily action within 2 days. |
| D20 | Hoje, Semana and Metas did not show how today's step relates to the year. | Each goal card in Metas shows its **ladder** (year, month, week, today, with state). Semana shows the **week goal** of each goal (x of y sessions, +40 XP). Hoje lists each goal's step for today and its week goal *after* the actions of the day, plus a card "Seu avanço real rendeu" with the latest ladder rewards. Eu shows where the XP came from (by rung). | Goal hierarchy E3 (Höchli et al. 2018); visibility is H | Owner test: "I understand what today's step does for my year". |
| D21 | The monthly analysis measured goals but not life; the wheel of life was frozen at the first access. | **Autoavaliação do mês**: readings, milestones, route decisions, then a new 0–10 score for each focus area of the wheel, then the vision. The new scores become a new, finalized wheel assessment (history kept). | Monitoring E1; wheel re-rating is H | Change of focus-area scores over months vs. goal readings. |
| D22 | The game's survival did not depend on real life: hero HP was fixed; the horde attacked on the week's planned total. | Max HP = gear HP × (0.5 + life/200), where life is the same 7-day constancy bar shown on Hoje; the horde's defence uses the sessions due so far this week; the tutorial (7 steps) explains that surviving means doing the daily actions. | H (game design) | Mundo visits vs. check-ins; owner test of the tutorial. |
| D23 | Wheel terms were opaque ("Pausa e reflexão", "Desenv. Pessoal"). | Every area has a one-line hint in everyday words; axes show their full name; "Roda de Equilíbrio" renamed **Roda da vida** everywhere. | Clarity (S) | Fewer "não entendi" answers in the first access. |

Known limitations, to discuss: unticking a milestone does not take back its XP (the ledger is append-only); the monthly
self-assessment page can be reopened in the same month (rewards are paid once per month, readings are recorded again);
a person who ticks everything without measuring ("Clicador") still earns 25% of XP from week goals; only readings
separate real progress from ticking.

Also fixed while testing: the game hash broke with Windows line endings (CRLF); the e2e read the data export with the
system encoding. After: 146 unit tests, 44 DB tests, 88/88 browser checks (including the two that failed before on
main), 11/11 persona checks; no horizontal overflow at 320, 360 and 390 px.

## 2026-12-07 (b) — Daily actions, Hoje as the daily centre, planning in the review

State before: main 7b1c04f. The owner's request is registered verbatim in
`registro/2026-12-07 — pedido do dono (UX mobile, ações diárias, Hoje, Semana).md`. Branch `ux-mobile-acoes-diarias`.
Not yet tested in a browser: the local environment had no PostgreSQL (see the PR).

| # | Problem | Decision | Class | How we will know |
|---|---|---|---|---|
| D12 | Constancy depended only on timed weekly sessions; nothing small happened every day, and water (a daily need) was only a penalty. | **Daily actions** (`habits`, `habit_logs`): no fixed time, chosen weekdays. *Beber água* exists for everyone, every day, cannot be removed. Actions tied to a goal pay the light base once per day (unique ledger index); care-only actions pay no XP (R5.3) but fill the life bar. Screen `/acoes` suggests the 2-minute versions the person already wrote. A day with no step toward a goal is flagged on Hoje and in the 7-day coverage strip. | Context-dependent repetition E1 (Lally 2010; Gardner 2012); tiny steps E3; the rules are H | Share of days with ≥ 1 goal-linked action done; retention at 4 weeks vs. before. |
| D13 | Hoje did not show progress or the hero; XP lived in other tabs. | Hoje = short sentence by the day's state → **hero frame** (round portrait, level, XP bar, **life bar**) → 3 numbers (today, week %, XP today) → daily actions → sessions. Life = due vs. done in the last 7 days (today counts only what is done), a proportion that never "kills" or removes levels. | Monitoring progress E1 (Harkin 2016); non-punitive bars E2 (Diefenbach & Müssig 2019 on Habitica); the HUD is H | Check-ins on Hoje per active day; opt-outs; qualitative: "I understand how I am doing" in owner tests. |
| D14 | Avoided sessions vanished: the week could be escaped silently. | **What is avoided accumulates**: a session skipped, or left without a record after the check-in window, gets one copy on Saturday at the first free time (`carried_from`, unique). The original stops counting as planned (counted once). Exceptions: exercise, nutrition and rest (cannot pile up), and *a vida está pesada* or the new reason **Doença ou imprevisto** (never carried, never billed). | Owner rule (S); the exceptions follow "responsibility, not guilt" (H); rest was added to the owner's list by us — confirm | Share of carried sessions done on Saturday; skips per activity before/after; complaints of overload. |
| D15 | The review recorded answers but did not plan anything. | Review = real numbers of the week (done, constancy, postponed, per goal) → the stalled-goal questions → one sentence → **planning**: choose which activities of each goal enter next week (`week_plans`); every active goal keeps ≥ 1 (park it instead); guard always stays; activities postponed ≥ 2 times in 4 weeks are flagged. Unchosen sessions of that week are cancelled; the scheduler only fills chosen ones. | Planning + monitoring E1 (Harkin 2016); GTD "one next action per project" (practice) | Reviews that end in a plan; done/planned the week after a planned review vs. not. |
| D16 | Semana did not lead with what matters; reviews left no trace in the month. | **Starred goals** (`goals.starred`) first in Semana and Metas; then week/month; then review and planning. Month view: gold round mark on review days (filled = done, outlined = upcoming, faded = missed). | S | Use of the star; reviews per month. |
| D17 | A long-term milestone could be ticked on day one. | A milestone opens only when its quarter starts (`milestoneOpen`), enforced in the database layer and shown locked with its opening date; number goals complete only through readings. Metas cards now answer "what, where am I, what moves it now" and list the sessions and daily actions that feed each goal. | Correction + S | No milestone ticked before its quarter (server refuses). |

Proposals that need the owner (not implemented): goal types by frequency/deadline/deliverable besides number and
milestones; a weekly "rest reserve" (1 day that does not lower life — Sharif & Shu 2017); a return bonus for daily
actions like the one for sessions; whether the review day should define the end of the week instead of Saturday.

Migration 0010 is additive (new tables and columns; one check widened). After: 134 unit tests green; DB and browser
checks updated, to run in CI.

## 2026-12-07 — First use in production (owner's walkthrough)

State before: PR #4 (fixes from the first real walkthrough) on top of main 17677a8. Every item below was asked for by
the owner after using the app in production; none has been tested with other users yet.

| # | Problem | Decision | Class | How we will know |
|---|---|---|---|---|
| D6 | The first access asked for everything (wheel, questions, vision, plan) before anything happened: "demorado e burocrático". | Two parts. **First access:** profile, the Life Vision with a guide box per step, the hero, then the world. **Part 2**, when the person taps "Montar plano": wheel, importance, readiness, questions, plan. The vision no longer starts from the discovery answers (it is written before them). | H (owner feedback, n=1); shorter first sessions are E3 (activation literature) | Share of new accounts that reach the world; share that starts part 2 within 3 days; vision quality (recognition/plausibility ratings) vs. before. |
| D7 | The weekly review showed on Saturday and Sunday about the week that was just starting. | The review opens on the person's review day (default Sunday, set in Eu → Configurações) and stays two days; early in the week it is about the week that ended. | Correction + S | Reviews done per week, before vs. after. |
| D8 | No way to see ahead: tomorrow, the month. | Hoje lists tomorrow (or the next planned day); Semana has a month calendar (past and scheduled from the database, further days projected from the confirmed week, labelled as projection). | S | Usage of the month view; no data written by projection. |
| D9 | The world kept the prototype's simulation panel and had no sense of arrival. | Simulation controls removed. Menu with week, scenarios (one change a week; two locked "em breve"), map with clickable places/people/shops, diary, credits. Arrival: black screen, scenario name typed, hero falls in; a 6-card presentation the first time. Shops renew every 8 h; the smith infuses weapons (3 stacks per level; Afiada → Flamejante → Rúnica → Astral). Soldiers spar in facing pairs. Game state saved on the server (size-capped). | H (game design) | Time in Mundo; return to Mundo; owner and user tests. |
| D10 | Nothing reached the person outside the app. | Web Push, one message a day at most (database primary key), in the hero's voice: dry humour, advice or encouragement; rarer when the person is away (daily up to 3 days, then every 3 days, then weekly, then a last message at 30 days). Never about the person's worth. Paused while the safety route is open. Only browser push services are accepted as endpoints (no SSRF). VAPID keys are generated by the server and kept in the database. | Reminders/implementation intentions E1 (e.g. Milkman 2021 nudges); the tone and cadence are H | Opt-in rate; next-day check-in after a notification vs. without; opt-outs. |
| D11 | Finds should feel alive. | While the person keeps opening the app the hero searches (8-hour windows, deterministic roll); after 2 days away it stops. Finds while watching appear on screen (use a key or keep it); finds while away go to the inventory and the notification. | H | Keys/chests opened; Mundo visits after a "achou um baú" notification. |

Daily job: Vercel Cron, 11:00 UTC (8:00 in Brasília); safe to call more than once (one notification per person per
day). Optional: set `CRON_SECRET` in Vercel to require Vercel's own header.

After: 163 unit/DB tests, 73 browser checks, 11 persona checks, all green. Migration 0009 is additive only.

## 2026-12-03 — Product evolution, step 1

State before: commit 454ba56; 132 unit/DB tests, 64 browser checks, 10 persona checks, all green. No real users yet,
so no product decision has been validated with people.

| # | Problem | Decision | Class | How we will know |
|---|---|---|---|---|
| D1 | Compensation billed the person who came back after days away (max water/steps on the return day), contradicting the comeback bonus. | Compensation only for a slip: if nothing was registered for 2+ days, yesterday is part of an absence; Hoje shows "Bom te ver de volta" and no bill. (`isReturn`, `yesterdayPenalty`) | Correction of an internal contradiction; return reward is E1 (Milkman et al. 2021) | Returning users' check-in in the 7 days after a return, with vs. without (historical). |
| D2 | Every 1-year goal had to be a number; relationships, character and goals that depend on others were distorted into proxies ("dinners per month"). | A goal is followed by **a number** or by **four quarterly milestones** (`goals.kind`, `milestones_done`). Route for milestones: on route with every due milestone done, attention with one missing, off route beyond. | E1 for specific goals (Locke & Latham) applies to both; the milestone form is E3 (backward planning, Park et al. 2017); the thresholds are H | Share of goals created as milestones; route and monthly completion for each kind; "the goal still feels like mine" at 3 months. |
| D3 | The monthly analysis showed "Fora da rota" and ended in a sentence; priorities could not change without deleting. | Every goal off route gets a decision: **keep**, **adjust** (goes to edit) or **park**. Parking stops future activities, keeps history, can be undone with one tap (`goal_decisions`, `goals.parked_at`). | Monitoring + action planning is E1 (Harkin et al. 2016); the three options are H | % of off-route goals with a decision other than "keep"; route of adjusted goals the next month; parked goals resumed vs. abandoned. |
| D4 | No outcome measure: the product could not tell whether it helps anyone. | One question, 1–7, "how clear is the direction of your life?" before the first question (skippable), after the vision (optional) and in each monthly analysis (optional) (`pulses`). Exported with the person's data. Usage funnel comes from timestamps already stored; no third-party analytics. | S (measurement), single-item scale is H | Change from `inicio` to `visao` and to month 3; correlation with route and retention. |
| D5 | The readiness screen promised "who is exploring gets no pressure; who started gets more challenge" — the app did neither. | Copy now says only what is true. Adapting the journey to readiness stays a proposal to test (see the doc). | Honesty | — |

Not changed, needs the owner's authorization: optional "no compensation"; legal review (LGPD, minors, sensitive data
in free text); specialist review of the crisis detection; adaptive journey by readiness.

After: 138 unit/DB tests, 69 browser checks, 11 persona checks, all green. Migration 0008 is additive only.
