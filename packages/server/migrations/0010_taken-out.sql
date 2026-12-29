ALTER TABLE "files" ADD COLUMN "out_of" text;--> statement-breakpoint
ALTER TABLE "files" ADD COLUMN "until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "jobs" ADD COLUMN "codes" jsonb DEFAULT '{}'::jsonb NOT NULL;