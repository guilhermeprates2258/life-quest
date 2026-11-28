-- Guarantees the database enforces even if application code has a bug.
CREATE EXTENSION IF NOT EXISTS btree_gist;
--> statement-breakpoint
-- R4.3: two scheduled or done activities of the same person can never overlap in time.
ALTER TABLE "activity_instances" ADD CONSTRAINT "no_overlap"
  EXCLUDE USING gist ("user_id" WITH =, "slot" WITH &&) WHERE ("status" IN ('scheduled', 'done'));
--> statement-breakpoint
ALTER TABLE "activity_instances" ADD CONSTRAINT "slot_bounded" CHECK (NOT isempty("slot") AND lower_inc("slot") AND NOT lower_inf("slot") AND NOT upper_inf("slot"));
--> statement-breakpoint
-- R2.5: evidence is the person's words, never empty and never more than 15 words.
ALTER TABLE "insights" ADD CONSTRAINT "evidence_quote" CHECK (
  char_length(btrim("evidence")) >= 3 AND array_length(regexp_split_to_array(btrim("evidence"), '\s+'), 1) <= 15
);
--> statement-breakpoint
-- R5: the XP ledger is append-only. Rows may only disappear together with their account (ON DELETE CASCADE).
CREATE OR REPLACE FUNCTION xp_ledger_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    RAISE EXCEPTION 'xp_ledger is append-only';
  END IF;
  IF EXISTS (SELECT 1 FROM users WHERE id = OLD.user_id) THEN
    RAISE EXCEPTION 'xp_ledger rows are deleted only with the account';
  END IF;
  RETURN OLD;
END $$;
--> statement-breakpoint
CREATE TRIGGER xp_ledger_no_update BEFORE UPDATE OR DELETE ON "xp_ledger" FOR EACH ROW EXECUTE FUNCTION xp_ledger_append_only();
--> statement-breakpoint
-- The goal chain points to a goal of the same person.
ALTER TABLE "goals" ADD CONSTRAINT "goals_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "goals"("id") ON DELETE CASCADE;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION goals_same_owner() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.parent_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM goals WHERE id = NEW.parent_id AND user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'parent goal belongs to another person';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER goals_owner BEFORE INSERT OR UPDATE ON "goals" FOR EACH ROW EXECUTE FUNCTION goals_same_owner();
