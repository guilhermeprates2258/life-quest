CREATE TABLE "goal_measurements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"goal_id" uuid NOT NULL,
	"measured_on" date NOT NULL,
	"value" real NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "measure_note_len" CHECK ("goal_measurements"."note" is null or char_length("goal_measurements"."note") <= 280)
);
--> statement-breakpoint
CREATE TABLE "monthly_reviews" (
	"user_id" uuid NOT NULL,
	"month" date NOT NULL,
	"recognition" smallint NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "monthly_reviews_user_id_month_pk" PRIMARY KEY("user_id","month"),
	CONSTRAINT "monthly_recognition" CHECK ("monthly_reviews"."recognition" between 1 and 7),
	CONSTRAINT "monthly_note_len" CHECK ("monthly_reviews"."note" is null or char_length("monthly_reviews"."note") <= 280)
);
--> statement-breakpoint
CREATE TABLE "penalties" (
	"user_id" uuid NOT NULL,
	"day" date NOT NULL,
	"kind" text NOT NULL,
	"missed" smallint NOT NULL,
	"amount" integer NOT NULL,
	"done_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "penalties_user_id_day_pk" PRIMARY KEY("user_id","day"),
	CONSTRAINT "penalty_kind" CHECK ("penalties"."kind" in ('agua','passos')),
	CONSTRAINT "penalty_cap" CHECK (("penalties"."kind" = 'agua' and "penalties"."amount" between 0 and 1000) or ("penalties"."kind" = 'passos' and "penalties"."amount" between 0 and 6000))
);
--> statement-breakpoint
ALTER TABLE "discovery_turns" DROP CONSTRAINT "turn_cap";--> statement-breakpoint
ALTER TABLE "goals" ADD COLUMN "indicator" text;--> statement-breakpoint
ALTER TABLE "goals" ADD COLUMN "unit" text;--> statement-breakpoint
ALTER TABLE "goals" ADD COLUMN "baseline" real;--> statement-breakpoint
ALTER TABLE "goals" ADD COLUMN "target" real;--> statement-breakpoint
ALTER TABLE "goals" ADD COLUMN "start_date" date;--> statement-breakpoint
ALTER TABLE "goals" ADD COLUMN "quarter_notes" text[];--> statement-breakpoint
ALTER TABLE "life_visions" ADD COLUMN "statement" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "penalty_kind" text;--> statement-breakpoint
ALTER TABLE "goal_measurements" ADD CONSTRAINT "goal_measurements_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goal_measurements" ADD CONSTRAINT "goal_measurements_goal_id_goals_id_fk" FOREIGN KEY ("goal_id") REFERENCES "public"."goals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "monthly_reviews" ADD CONSTRAINT "monthly_reviews_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "penalties" ADD CONSTRAINT "penalties_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "measure_goal" ON "goal_measurements" USING btree ("goal_id","measured_on");--> statement-breakpoint
ALTER TABLE "discovery_turns" ADD CONSTRAINT "turn_cap" CHECK ("discovery_turns"."position" between 0 and 14);--> statement-breakpoint
-- A measurement can only point to the same person's goal.
CREATE OR REPLACE FUNCTION measurements_same_owner() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM goals WHERE id = NEW.goal_id AND user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'goal belongs to another person';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER measurements_owner BEFORE INSERT OR UPDATE ON "goal_measurements" FOR EACH ROW EXECUTE FUNCTION measurements_same_owner();
--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profile_penalty_kind" CHECK ("penalty_kind" IS NULL OR "penalty_kind" IN ('agua','passos'));
--> statement-breakpoint
-- A measurable goal moves somewhere: the target differs from where it starts.
ALTER TABLE "goals" ADD CONSTRAINT "goal_measurable" CHECK ("indicator" IS NULL OR ("unit" IS NOT NULL AND "baseline" IS NOT NULL AND "target" IS NOT NULL AND "target" <> "baseline" AND "start_date" IS NOT NULL));
