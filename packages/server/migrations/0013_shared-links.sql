CREATE TABLE "shared" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner" uuid NOT NULL,
	"code" text NOT NULL,
	"signer" text NOT NULL,
	"parts" jsonb NOT NULL,
	"of" text,
	"made_at" timestamp with time zone DEFAULT now() NOT NULL,
	"gone_at" timestamp with time zone,
	CONSTRAINT "shared_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "shared_films" (
	"shared" uuid NOT NULL,
	"part" integer NOT NULL,
	"film" "bytea" NOT NULL,
	CONSTRAINT "shared_films_shared_part_pk" PRIMARY KEY("shared","part")
);
--> statement-breakpoint
ALTER TABLE "shared" ADD CONSTRAINT "shared_owner_people_id_fk" FOREIGN KEY ("owner") REFERENCES "public"."people"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shared_films" ADD CONSTRAINT "shared_films_shared_shared_id_fk" FOREIGN KEY ("shared") REFERENCES "public"."shared"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "shared_owner" ON "shared" USING btree ("owner","made_at");