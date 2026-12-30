CREATE TABLE "unlearned" (
	"owner" uuid NOT NULL,
	"mark" text NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "unlearned_owner_mark_pk" PRIMARY KEY("owner","mark")
);
--> statement-breakpoint
ALTER TABLE "unlearned" ADD CONSTRAINT "unlearned_owner_people_id_fk" FOREIGN KEY ("owner") REFERENCES "public"."people"("id") ON DELETE cascade ON UPDATE no action;