ALTER TABLE "xp_ledger" DROP CONSTRAINT "xp_reason";--> statement-breakpoint
ALTER TABLE "xp_ledger" ADD COLUMN "goal_id" uuid;--> statement-breakpoint
ALTER TABLE "xp_ledger" ADD COLUMN "period" date;--> statement-breakpoint
CREATE UNIQUE INDEX "xp_once_per_goal_period" ON "xp_ledger" USING btree ("user_id","reason","goal_id","period") WHERE "xp_ledger"."goal_id" is not null and "xp_ledger"."period" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "xp_once_per_period" ON "xp_ledger" USING btree ("user_id","reason","period") WHERE "xp_ledger"."goal_id" is null and "xp_ledger"."period" is not null;--> statement-breakpoint
ALTER TABLE "xp_ledger" ADD CONSTRAINT "xp_reason" CHECK ("xp_ledger"."reason" in ('atividade','marco','retomada','habito','semana','mes','meta'));