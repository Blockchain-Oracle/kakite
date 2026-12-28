ALTER TABLE "used" ADD COLUMN "live" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "used" ADD COLUMN "theirs" text;--> statement-breakpoint
ALTER TABLE "used" ADD COLUMN "film" text;--> statement-breakpoint
CREATE INDEX "used_film" ON "used" USING btree ("film") WHERE "used"."film" is not null;