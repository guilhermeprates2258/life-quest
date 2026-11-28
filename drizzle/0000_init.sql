CREATE TABLE "activities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"goal_id" uuid,
	"micro_key" text NOT NULL,
	"title" text NOT NULL,
	"duration_min" smallint NOT NULL,
	"difficulty" text NOT NULL,
	"period" text DEFAULT 'qualquer' NOT NULL,
	"protects_guard" boolean DEFAULT false NOT NULL,
	"anchor" text,
	"minimum_version" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "act_duration" CHECK ("activities"."duration_min" between 5 and 180),
	CONSTRAINT "act_difficulty" CHECK ("activities"."difficulty" in ('leve','moderada','exigente'))
);
--> statement-breakpoint
CREATE TABLE "activity_instances" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"activity_id" uuid NOT NULL,
	"slot" "tstzrange" NOT NULL,
	"status" text DEFAULT 'scheduled' NOT NULL,
	"done_at" timestamp with time zone,
	CONSTRAINT "inst_status" CHECK ("activity_instances"."status" in ('scheduled','done','skipped','cancelled'))
);
--> statement-breakpoint
CREATE TABLE "discovery_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"status" text DEFAULT 'aberta' NOT NULL,
	"wheel_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "discovery_turns" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"position" smallint NOT NULL,
	"step" text NOT NULL,
	"follow_up" boolean DEFAULT false NOT NULL,
	"question" text NOT NULL,
	"answer" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "turn_cap" CHECK ("discovery_turns"."position" between 0 and 10)
);
--> statement-breakpoint
CREATE TABLE "focus_guard" (
	"user_id" uuid NOT NULL,
	"micro_key" text NOT NULL,
	"kind" text NOT NULL,
	CONSTRAINT "focus_guard_user_id_micro_key_kind_pk" PRIMARY KEY("user_id","micro_key","kind"),
	CONSTRAINT "fg_kind" CHECK ("focus_guard"."kind" in ('foco','guarda'))
);
--> statement-breakpoint
CREATE TABLE "goals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"parent_id" uuid,
	"horizon_years" smallint NOT NULL,
	"micro_key" text,
	"title" text NOT NULL,
	"definition_of_done" text,
	"pressured_axes" text[] DEFAULT '{}'::text[] NOT NULL,
	"price_text" text,
	"price_decision" text DEFAULT 'pendente' NOT NULL,
	"readiness" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "goal_horizon" CHECK ("goals"."horizon_years" in (1,3,5,10)),
	CONSTRAINT "goal_price_decision" CHECK ("goals"."price_decision" in ('pendente','aceito','outra_rota')),
	CONSTRAINT "goal_price_required" CHECK ("goals"."horizon_years" <> 1 or "goals"."price_text" is not null)
);
--> statement-breakpoint
CREATE TABLE "heroes" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"model" text NOT NULL,
	"name" text NOT NULL,
	"skin" smallint DEFAULT 1 NOT NULL,
	"hair" text NOT NULL,
	"hair_color" smallint DEFAULT 0 NOT NULL,
	"eyes" smallint DEFAULT 0 NOT NULL,
	"sig" text DEFAULT '#3f8b85' NOT NULL,
	"beard" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "importance_marks" (
	"user_id" uuid NOT NULL,
	"micro_key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "importance_marks_user_id_micro_key_pk" PRIMARY KEY("user_id","micro_key")
);
--> statement-breakpoint
CREATE TABLE "insights" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"session_id" uuid,
	"micro_key" text,
	"component" text,
	"valence" text,
	"intensity" smallint,
	"evidence" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "profiles" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"display_name" text,
	"birth_year" smallint,
	"agreed_at" timestamp with time zone,
	"readiness" text,
	"onboarding_done_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "profiles_readiness" CHECK ("profiles"."readiness" is null or "profiles"."readiness" in ('explorador','decidido','em_movimento','manutencao','retomada')),
	CONSTRAINT "profiles_name_len" CHECK ("profiles"."display_name" is null or char_length("profiles"."display_name") between 2 and 40)
);
--> statement-breakpoint
CREATE TABLE "routines" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"sleep_start" text NOT NULL,
	"sleep_end" text NOT NULL,
	"work_hours" real DEFAULT 0 NOT NULL,
	"work_start" text,
	"study_hours" real DEFAULT 0 NOT NULL,
	"study_start" text,
	"commute_hours" real DEFAULT 0 NOT NULL,
	"care_hours" real DEFAULT 0 NOT NULL,
	"stress" text DEFAULT 'medio' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "routine_stress" CHECK ("routines"."stress" in ('baixo','medio','alto')),
	CONSTRAINT "routine_hours" CHECK ("routines"."work_hours" + "routines"."study_hours" + "routines"."commute_hours" + "routines"."care_hours" <= 24)
);
--> statement-breakpoint
CREATE TABLE "safety_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"level" text NOT NULL,
	"source" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sessions_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wheel_assessments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"scores" smallint[] NOT NULL,
	"complete" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "wheel_24" CHECK (array_length("wheel_assessments"."scores", 1) = 24),
	CONSTRAINT "wheel_range" CHECK (0 <= all("wheel_assessments"."scores") and 10 >= all("wheel_assessments"."scores"))
);
--> statement-breakpoint
CREATE TABLE "xp_ledger" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"amount" integer NOT NULL,
	"reason" text NOT NULL,
	"instance_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "xp_reason" CHECK ("xp_ledger"."reason" in ('atividade','marco','retomada')),
	CONSTRAINT "xp_nonneg" CHECK ("xp_ledger"."amount" >= 0)
);
--> statement-breakpoint
ALTER TABLE "activities" ADD CONSTRAINT "activities_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activities" ADD CONSTRAINT "activities_goal_id_goals_id_fk" FOREIGN KEY ("goal_id") REFERENCES "public"."goals"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_instances" ADD CONSTRAINT "activity_instances_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_instances" ADD CONSTRAINT "activity_instances_activity_id_activities_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."activities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "discovery_sessions" ADD CONSTRAINT "discovery_sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "discovery_sessions" ADD CONSTRAINT "discovery_sessions_wheel_id_wheel_assessments_id_fk" FOREIGN KEY ("wheel_id") REFERENCES "public"."wheel_assessments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "discovery_turns" ADD CONSTRAINT "discovery_turns_session_id_discovery_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."discovery_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "discovery_turns" ADD CONSTRAINT "discovery_turns_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "focus_guard" ADD CONSTRAINT "focus_guard_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goals" ADD CONSTRAINT "goals_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "heroes" ADD CONSTRAINT "heroes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "importance_marks" ADD CONSTRAINT "importance_marks_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "insights" ADD CONSTRAINT "insights_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "insights" ADD CONSTRAINT "insights_session_id_discovery_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."discovery_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "routines" ADD CONSTRAINT "routines_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "safety_events" ADD CONSTRAINT "safety_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wheel_assessments" ADD CONSTRAINT "wheel_assessments_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "xp_ledger" ADD CONSTRAINT "xp_ledger_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "xp_ledger" ADD CONSTRAINT "xp_ledger_instance_id_activity_instances_id_fk" FOREIGN KEY ("instance_id") REFERENCES "public"."activity_instances"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "inst_user" ON "activity_instances" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "turn_position" ON "discovery_turns" USING btree ("session_id","position");--> statement-breakpoint
CREATE INDEX "insights_user" ON "insights" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "sessions_user" ON "sessions" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_lower" ON "users" USING btree (lower("email"));--> statement-breakpoint
CREATE INDEX "wheel_user_created" ON "wheel_assessments" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "xp_user" ON "xp_ledger" USING btree ("user_id");