CREATE TABLE "habit_logs" (
	"user_id" uuid NOT NULL,
	"habit_id" uuid NOT NULL,
	"day" date NOT NULL,
	"done_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "habit_logs_habit_id_day_pk" PRIMARY KEY("habit_id","day")
);
--> statement-breakpoint
CREATE TABLE "habits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"title" text NOT NULL,
	"target" text,
	"goal_id" uuid,
	"days" smallint DEFAULT 127 NOT NULL,
	"builtin" text,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "habit_days" CHECK ("habits"."days" between 1 and 127),
	CONSTRAINT "habit_title_len" CHECK (char_length("habits"."title") between 2 and 60),
	CONSTRAINT "habit_target_len" CHECK ("habits"."target" is null or char_length("habits"."target") <= 30),
	CONSTRAINT "habit_builtin" CHECK ("habits"."builtin" is null or ("habits"."builtin" = 'agua' and "habits"."days" = 127))
);
--> statement-breakpoint
CREATE TABLE "week_plans" (
	"user_id" uuid NOT NULL,
	"week_start" date NOT NULL,
	"activity_ids" uuid[] NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "week_plans_user_id_week_start_pk" PRIMARY KEY("user_id","week_start")
);
--> statement-breakpoint
ALTER TABLE "activity_instances" DROP CONSTRAINT "inst_skip_reason";--> statement-breakpoint
ALTER TABLE "xp_ledger" DROP CONSTRAINT "xp_reason";--> statement-breakpoint
ALTER TABLE "activity_instances" ADD COLUMN "carried_from" uuid;--> statement-breakpoint
ALTER TABLE "goals" ADD COLUMN "starred" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "xp_ledger" ADD COLUMN "habit_id" uuid;--> statement-breakpoint
ALTER TABLE "xp_ledger" ADD COLUMN "habit_day" date;--> statement-breakpoint
ALTER TABLE "habit_logs" ADD CONSTRAINT "habit_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "habit_logs" ADD CONSTRAINT "habit_logs_habit_id_habits_id_fk" FOREIGN KEY ("habit_id") REFERENCES "public"."habits"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "habits" ADD CONSTRAINT "habits_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "habits" ADD CONSTRAINT "habits_goal_id_goals_id_fk" FOREIGN KEY ("goal_id") REFERENCES "public"."goals"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "week_plans" ADD CONSTRAINT "week_plans_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "habit_logs_user_day" ON "habit_logs" USING btree ("user_id","day");--> statement-breakpoint
CREATE INDEX "habits_user" ON "habits" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "habits_builtin_once" ON "habits" USING btree ("user_id","builtin") WHERE "habits"."builtin" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "inst_carried_once" ON "activity_instances" USING btree ("carried_from") WHERE "activity_instances"."carried_from" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "xp_once_per_habit_day" ON "xp_ledger" USING btree ("habit_id","habit_day") WHERE "xp_ledger"."habit_id" is not null;--> statement-breakpoint
ALTER TABLE "activity_instances" ADD CONSTRAINT "inst_skip_reason" CHECK ("activity_instances"."skip_reason" is null or "activity_instances"."skip_reason" in ('nao_sei_como','nao_consigo','tempo_energia','deixei_depois','esqueci','nao_importante','vida_pesada','imprevisto'));--> statement-breakpoint
ALTER TABLE "xp_ledger" ADD CONSTRAINT "xp_reason" CHECK ("xp_ledger"."reason" in ('atividade','marco','retomada','habito'));