CREATE TABLE "cards" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner" uuid NOT NULL,
	"n" bigint NOT NULL,
	"group" uuid,
	"way" text NOT NULL,
	"does" text NOT NULL,
	"app" text,
	"account" text,
	"to" jsonb NOT NULL,
	"about" text,
	"words" text NOT NULL,
	"place" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"print" text NOT NULL,
	"stands" text DEFAULT 'waiting' NOT NULL,
	"tries" integer DEFAULT 0 NOT NULL,
	"leaves_at" timestamp with time zone,
	"why" text,
	"link" text,
	"made_at" timestamp with time zone DEFAULT now() NOT NULL,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"stood_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cards" ADD CONSTRAINT "cards_owner_people_id_fk" FOREIGN KEY ("owner") REFERENCES "public"."people"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "cards_owner_n" ON "cards" USING btree ("owner","n");--> statement-breakpoint
CREATE INDEX "cards_going" ON "cards" USING btree ("stands") WHERE "cards"."stands" in ('counting', 'sending');