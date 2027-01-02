CREATE TABLE "put_away" (
	"job" uuid NOT NULL,
	"at" uuid NOT NULL,
	"n" integer NOT NULL,
	"ids" text[] NOT NULL,
	"went" boolean DEFAULT false NOT NULL,
	CONSTRAINT "put_away_job_at_n_pk" PRIMARY KEY("job","at","n")
);
--> statement-breakpoint
ALTER TABLE "put_away" ADD CONSTRAINT "put_away_job_jobs_id_fk" FOREIGN KEY ("job") REFERENCES "public"."jobs"("id") ON DELETE cascade ON UPDATE no action;