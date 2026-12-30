CREATE TABLE "talk_links" (
	"code" text PRIMARY KEY NOT NULL,
	"owner" uuid NOT NULL,
	"made_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "talk_links" ADD CONSTRAINT "talk_links_owner_people_id_fk" FOREIGN KEY ("owner") REFERENCES "public"."people"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "talk_links_open" ON "talk_links" USING btree ("owner") WHERE "talk_links"."ended_at" is null;