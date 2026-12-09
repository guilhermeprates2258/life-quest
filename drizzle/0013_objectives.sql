CREATE TABLE "objectives" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"horizon" smallint NOT NULL,
	"micro_key" text NOT NULL,
	"title" text NOT NULL,
	"how" text,
	"done_at" timestamp with time zone,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "objective_horizon" CHECK ("objectives"."horizon" in (3, 5)),
	CONSTRAINT "objective_title_len" CHECK (char_length("objectives"."title") between 3 and 80),
	CONSTRAINT "objective_how_len" CHECK ("objectives"."how" is null or char_length("objectives"."how") <= 80)
);
--> statement-breakpoint
ALTER TABLE "objectives" ADD CONSTRAINT "objectives_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "objectives_user" ON "objectives" USING btree ("user_id","horizon");