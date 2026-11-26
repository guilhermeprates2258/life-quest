CREATE TABLE "checkins" (
	"user_id" uuid NOT NULL,
	"day" date NOT NULL,
	"reflection" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "checkins_user_id_day_pk" PRIMARY KEY("user_id","day"),
	CONSTRAINT "checkin_reflection_len" CHECK ("checkins"."reflection" is null or char_length("checkins"."reflection") <= 280)
);
--> statement-breakpoint
CREATE TABLE "life_visions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"version" smallint NOT NULL,
	"portrait" text NOT NULL,
	"identities" jsonb NOT NULL,
	"values" text[] NOT NULL,
	"feared" text,
	"recognition" smallint NOT NULL,
	"plausibility" smallint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vision_scores" CHECK ("life_visions"."recognition" between 1 and 7 and "life_visions"."plausibility" between 1 and 7),
	CONSTRAINT "vision_values" CHECK (cardinality("life_visions"."values") = 3),
	CONSTRAINT "vision_portrait_len" CHECK (char_length("life_visions"."portrait") <= 900)
);
--> statement-breakpoint
ALTER TABLE "activities" ADD COLUMN "days" smallint DEFAULT 127 NOT NULL;--> statement-breakpoint
ALTER TABLE "goals" ADD COLUMN "motives" smallint[];--> statement-breakpoint
ALTER TABLE "goals" ADD COLUMN "self_concordance" smallint;--> statement-breakpoint
ALTER TABLE "goals" ADD COLUMN "obstacle" text;--> statement-breakpoint
ALTER TABLE "goals" ADD COLUMN "if_then" text;--> statement-breakpoint
ALTER TABLE "goals" ADD COLUMN "estimated_hours" integer;--> statement-breakpoint
ALTER TABLE "goals" ADD COLUMN "deadline_weeks" smallint;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "timezone" text DEFAULT 'America/Sao_Paulo' NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "plan_confirmed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "checkins" ADD CONSTRAINT "checkins_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "life_visions" ADD CONSTRAINT "life_visions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "vision_user_version" ON "life_visions" USING btree ("user_id","version");--> statement-breakpoint
CREATE INDEX "act_user" ON "activities" USING btree ("user_id");--> statement-breakpoint
ALTER TABLE "activities" ADD CONSTRAINT "act_days" CHECK ("activities"."days" between 1 and 127);--> statement-breakpoint
ALTER TABLE "goals" ADD CONSTRAINT "goal_motives" CHECK ("goals"."motives" is null or (cardinality("goals"."motives") = 4 and 1 <= all("goals"."motives") and 7 >= all("goals"."motives")));--> statement-breakpoint
ALTER TABLE "goals" ADD CONSTRAINT "goal_deadline" CHECK ("goals"."deadline_weeks" is null or "goals"."deadline_weeks" between 4 and 520);--> statement-breakpoint
-- An activity can only point to the same person's goal, and an instance only to the same person's activity.
CREATE OR REPLACE FUNCTION activities_same_owner() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.goal_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM goals WHERE id = NEW.goal_id AND user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'goal belongs to another person';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER activities_owner BEFORE INSERT OR UPDATE ON "activities" FOR EACH ROW EXECUTE FUNCTION activities_same_owner();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION instances_same_owner() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM activities WHERE id = NEW.activity_id AND user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'activity belongs to another person';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER instances_owner BEFORE INSERT OR UPDATE ON "activity_instances" FOR EACH ROW EXECUTE FUNCTION instances_same_owner();
--> statement-breakpoint
-- One XP row per completed instance: a double tap can never pay twice.
CREATE UNIQUE INDEX "xp_once_per_instance" ON "xp_ledger" ("instance_id") WHERE "instance_id" IS NOT NULL;
