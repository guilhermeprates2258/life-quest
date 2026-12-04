/* Turns a stored goal into the GoalStep's starting values (server side, shared by /plano and /metas/[id]). */
import type { goals } from "@/db/schema";

export function goalInit(g: typeof goals.$inferSelect) {
  return {
    title: g.title,
    definitionOfDone: g.definitionOfDone ?? "",
    priceText: g.priceText ?? "",
    pressuredAxes: g.pressuredAxes,
    priceDecision: g.priceDecision,
    motives: g.motives ?? null,
    obstacle: g.obstacle ?? "",
    ifThen: g.ifThen ?? "",
    estimatedHours: g.estimatedHours ?? 60,
    indicator: g.indicator ?? "",
    unit: g.unit ?? "",
    baseline: g.baseline,
    target: g.target,
    startDate: g.startDate,
    quarterNotes: g.quarterNotes ?? [],
    kind: g.kind,
  };
}
