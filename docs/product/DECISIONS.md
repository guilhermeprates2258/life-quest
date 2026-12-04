# Decision log

Newest first. Each entry: the problem, the decision, the evidence class and how we will know it worked.
Evidence classes: **E1** consolidated (meta-analyses, large trials) · **E2** promising, limited · **E3** practice
derived from a theory · **H** design hypothesis to test with users · **S** strategic decision.

The full diagnosis and evolution plan (Portuguese, for the owner) lives in the Claude Doc
"Life Quest — diagnóstico e evolução do produto" (2026-12-03).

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
