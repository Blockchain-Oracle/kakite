CREATE TABLE "gone_since" (
	"id" uuid PRIMARY KEY NOT NULL,
	"what" text NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "joined" (
	"person" uuid PRIMARY KEY NOT NULL,
	"email" text,
	"now" uuid NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "joined_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "noted" (
	"name" text PRIMARY KEY NOT NULL,
	"says" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "joined" ADD CONSTRAINT "joined_now_people_id_fk" FOREIGN KEY ("now") REFERENCES "public"."people"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "joined_now" ON "joined" USING btree ("now");