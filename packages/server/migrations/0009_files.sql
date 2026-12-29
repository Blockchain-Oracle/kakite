CREATE TABLE "file_bytes" (
	"id" uuid PRIMARY KEY NOT NULL,
	"whole" "bytea" NOT NULL,
	"picture" "bytea",
	"print" "bytea"
);
--> statement-breakpoint
CREATE TABLE "files" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner" uuid NOT NULL,
	"n" bigint NOT NULL,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"size" integer NOT NULL,
	"asked" text NOT NULL,
	"open" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"job" uuid NOT NULL,
	"step" text NOT NULL,
	"number" integer,
	"picked" boolean DEFAULT false NOT NULL,
	"before" uuid,
	"wide" integer,
	"high" integer,
	"prints" boolean DEFAULT false NOT NULL,
	"gone" boolean DEFAULT false NOT NULL,
	"gone_at" timestamp with time zone,
	"made_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "jobs" ADD COLUMN "wakes_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "file_bytes" ADD CONSTRAINT "file_bytes_id_files_id_fk" FOREIGN KEY ("id") REFERENCES "public"."files"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "files" ADD CONSTRAINT "files_owner_people_id_fk" FOREIGN KEY ("owner") REFERENCES "public"."people"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "files_owner_n" ON "files" USING btree ("owner","n");--> statement-breakpoint
CREATE INDEX "files_job" ON "files" USING btree ("job");