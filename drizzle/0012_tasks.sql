CREATE TABLE "tasks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"title" text NOT NULL,
	"micro_key" text NOT NULL,
	"week_start" date NOT NULL,
	"day" date,
	"done_day" date,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "task_title_len" CHECK (char_length("tasks"."title") between 2 and 60),
	CONSTRAINT "task_week_sunday" CHECK (extract(dow from "tasks"."week_start") = 0),
	CONSTRAINT "task_day_in_week" CHECK ("tasks"."day" is null or ("tasks"."day" >= "tasks"."week_start" and "tasks"."day" <= "tasks"."week_start" + 6))
);
--> statement-breakpoint
ALTER TABLE "xp_ledger" DROP CONSTRAINT "xp_reason";--> statement-breakpoint
ALTER TABLE "xp_ledger" ADD COLUMN "task_id" uuid;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "tasks_user_week" ON "tasks" USING btree ("user_id","week_start");--> statement-breakpoint
CREATE UNIQUE INDEX "xp_once_per_task" ON "xp_ledger" USING btree ("task_id") WHERE "xp_ledger"."task_id" is not null;--> statement-breakpoint
ALTER TABLE "xp_ledger" ADD CONSTRAINT "xp_reason" CHECK ("xp_ledger"."reason" in ('atividade','marco','retomada','habito','semana','mes','meta','tarefa'));