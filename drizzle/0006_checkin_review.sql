CREATE TABLE "weekly_reviews" (
	"user_id" uuid NOT NULL,
	"week_start" date NOT NULL,
	"planned" smallint NOT NULL,
	"done" smallint NOT NULL,
	"goal_id" uuid,
	"want" smallint,
	"if_easy" boolean,
	"obstacle" text,
	"cause" smallint,
	"agreed" boolean,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "weekly_reviews_user_id_week_start_pk" PRIMARY KEY("user_id","week_start"),
	CONSTRAINT "review_want" CHECK ("weekly_reviews"."want" is null or "weekly_reviews"."want" between 0 and 10),
	CONSTRAINT "review_cause" CHECK ("weekly_reviews"."cause" is null or "weekly_reviews"."cause" between 1 and 8),
	CONSTRAINT "review_note_len" CHECK ("weekly_reviews"."note" is null or char_length("weekly_reviews"."note") <= 280)
);
--> statement-breakpoint
ALTER TABLE "activity_instances" ADD COLUMN "done_version" text;--> statement-breakpoint
ALTER TABLE "activity_instances" ADD COLUMN "skip_reason" text;--> statement-breakpoint
ALTER TABLE "weekly_reviews" ADD CONSTRAINT "weekly_reviews_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "weekly_reviews" ADD CONSTRAINT "weekly_reviews_goal_id_goals_id_fk" FOREIGN KEY ("goal_id") REFERENCES "public"."goals"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_instances" ADD CONSTRAINT "inst_version" CHECK ("activity_instances"."done_version" is null or "activity_instances"."done_version" in ('completa','minima'));--> statement-breakpoint
ALTER TABLE "activity_instances" ADD CONSTRAINT "inst_skip_reason" CHECK ("activity_instances"."skip_reason" is null or "activity_instances"."skip_reason" in ('nao_sei_como','nao_consigo','tempo_energia','deixei_depois','esqueci','nao_importante','vida_pesada'));--> statement-breakpoint
UPDATE "activity_instances" SET "done_version" = 'completa' WHERE "status" = 'done' AND "done_version" IS NULL;
--> statement-breakpoint
-- A review can only point to the same person's goal.
CREATE OR REPLACE FUNCTION reviews_same_owner() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.goal_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM goals WHERE id = NEW.goal_id AND user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'goal belongs to another person';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER reviews_owner BEFORE INSERT OR UPDATE ON "weekly_reviews" FOR EACH ROW EXECUTE FUNCTION reviews_same_owner();
