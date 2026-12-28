CREATE TABLE "deleted" (
	"person" uuid PRIMARY KEY NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
-- Not kept any more: see people.ts.
UPDATE "sessions" SET "address" = null;
