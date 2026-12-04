CREATE TABLE "goal_decisions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"goal_id" uuid NOT NULL,
	"decided_on" date NOT NULL,
	"decision" text NOT NULL,
	"route" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "goal_decision" CHECK ("goal_decisions"."decision" in ('manter','ajustar','estacionar','retomar'))
);
--> statement-breakpoint
CREATE TABLE "pulses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"question" text NOT NULL,
	"moment" text NOT NULL,
	"value" smallint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pulse_question" CHECK ("pulses"."question" in ('clareza')),
	CONSTRAINT "pulse_moment" CHECK ("pulses"."moment" in ('inicio','visao','mensal')),
	CONSTRAINT "pulse_value" CHECK ("pulses"."value" between 1 and 7)
);
--> statement-breakpoint
ALTER TABLE "goals" ADD COLUMN "kind" text DEFAULT 'numero' NOT NULL;--> statement-breakpoint
ALTER TABLE "goals" ADD COLUMN "milestones_done" boolean[];--> statement-breakpoint
ALTER TABLE "goals" ADD COLUMN "parked_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "goal_decisions" ADD CONSTRAINT "goal_decisions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goal_decisions" ADD CONSTRAINT "goal_decisions_goal_id_goals_id_fk" FOREIGN KEY ("goal_id") REFERENCES "public"."goals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pulses" ADD CONSTRAINT "pulses_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "goal_decisions_user" ON "goal_decisions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "pulses_user" ON "pulses" USING btree ("user_id");--> statement-breakpoint
ALTER TABLE "goals" ADD CONSTRAINT "goal_kind" CHECK ("goals"."kind" in ('numero','marcos'));--> statement-breakpoint
ALTER TABLE "goals" ADD CONSTRAINT "goal_milestones" CHECK ("goals"."kind" <> 'marcos' or ("goals"."indicator" is null and "goals"."start_date" is not null and cardinality("goals"."quarter_notes") = 4 and cardinality("goals"."milestones_done") = 4));--> statement-breakpoint
-- A decision can only be about the person's own goal.
CREATE OR REPLACE FUNCTION goal_decisions_same_owner() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM goals WHERE id = NEW.goal_id AND user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'goal belongs to another person';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER goal_decisions_owner BEFORE INSERT OR UPDATE ON "goal_decisions" FOR EACH ROW EXECUTE FUNCTION goal_decisions_same_owner();
