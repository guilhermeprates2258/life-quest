ALTER TABLE "wheel_assessments" ADD COLUMN "finalized_at" timestamp with time zone;--> statement-breakpoint
UPDATE "wheel_assessments" SET "finalized_at" = "created_at" WHERE "complete";--> statement-breakpoint
ALTER TABLE "wheel_assessments" ADD CONSTRAINT "wheel_complete_no_nulls" CHECK (not "wheel_assessments"."complete" or array_position("wheel_assessments"."scores", null) is null);--> statement-breakpoint
ALTER TABLE "wheel_assessments" ADD CONSTRAINT "wheel_final_complete" CHECK ("wheel_assessments"."finalized_at" is null or "wheel_assessments"."complete");--> statement-breakpoint
-- XP ledger: still append-only, but a row may lose its link to an instance that was deleted (ON DELETE SET NULL),
-- so deleting an activity with history never fails and the earned XP stays.
CREATE OR REPLACE FUNCTION xp_ledger_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF OLD.instance_id IS NOT NULL AND NEW.instance_id IS NULL
       AND NEW.id = OLD.id AND NEW.user_id = OLD.user_id AND NEW.amount = OLD.amount AND NEW.reason = OLD.reason AND NEW.created_at = OLD.created_at THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'xp_ledger is append-only';
  END IF;
  IF EXISTS (SELECT 1 FROM users WHERE id = OLD.user_id) THEN
    RAISE EXCEPTION 'xp_ledger rows are deleted only with the account';
  END IF;
  RETURN OLD;
END $$;
--> statement-breakpoint
-- One open Discovery per person; older duplicates (from before this rule) are closed.
UPDATE "discovery_sessions" d SET "status" = 'abandonada'
  WHERE "status" = 'aberta' AND EXISTS (SELECT 1 FROM "discovery_sessions" o WHERE o."user_id" = d."user_id" AND o."status" = 'aberta' AND (o."created_at", o."id") > (d."created_at", d."id"));
--> statement-breakpoint
CREATE UNIQUE INDEX "discovery_one_open" ON "discovery_sessions" ("user_id") WHERE "status" = 'aberta';
--> statement-breakpoint
ALTER TABLE "discovery_sessions" ADD CONSTRAINT "discovery_status" CHECK ("status" IN ('aberta','concluida','abandonada'));
--> statement-breakpoint
ALTER TABLE "heroes" ADD CONSTRAINT "hero_name_len" CHECK (char_length("name") BETWEEN 2 AND 16);
--> statement-breakpoint
ALTER TABLE "safety_events" ADD CONSTRAINT "safety_level" CHECK ("level" IN ('apoio','crise','retomada'));
