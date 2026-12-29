CREATE TABLE "actions" (
	"name" text PRIMARY KEY NOT NULL,
	"print" text NOT NULL,
	"is" text NOT NULL,
	"inputs" jsonb NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "jobs" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner" uuid NOT NULL,
	"n" bigint NOT NULL,
	"asked" text NOT NULL,
	"stands" text DEFAULT 'going' NOT NULL,
	"steps" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"shows" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"heard" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"said_since" text[] DEFAULT '{}'::text[] NOT NULL,
	"undoes" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"undoing" text[] DEFAULT '{}'::text[] NOT NULL,
	"from" jsonb NOT NULL,
	"read_others" boolean DEFAULT false NOT NULL,
	"rounds" integer DEFAULT 0 NOT NULL,
	"micros" bigint DEFAULT 0 NOT NULL,
	"took_ms" integer DEFAULT 0 NOT NULL,
	"held_by" uuid,
	"held_until" timestamp with time zone,
	"gone" boolean DEFAULT false NOT NULL,
	"made_at" timestamp with time zone DEFAULT now() NOT NULL,
	"stood_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cards" ADD COLUMN "more" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_owner_people_id_fk" FOREIGN KEY ("owner") REFERENCES "public"."people"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "jobs_owner_n" ON "jobs" USING btree ("owner","n");--> statement-breakpoint
CREATE INDEX "jobs_open" ON "jobs" USING btree ("stands") WHERE "jobs"."stands" in ('going', 'waits');