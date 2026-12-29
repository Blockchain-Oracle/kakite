CREATE TABLE "connected" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner" uuid NOT NULL,
	"n" bigint NOT NULL,
	"app" text NOT NULL,
	"name" text NOT NULL,
	"there" uuid NOT NULL,
	"account" text,
	"link" jsonb,
	"who" text,
	"called" text,
	"stands" text DEFAULT 'coming' NOT NULL,
	"may" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"uses" text[] DEFAULT '{}'::text[] NOT NULL,
	"address" text,
	"keys" text,
	"does" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"trusts" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"ends_at" timestamp with time zone,
	"gone" boolean DEFAULT false NOT NULL,
	"made_at" timestamp with time zone DEFAULT now() NOT NULL,
	"stood_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "given_back" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account" text,
	"of" uuid NOT NULL,
	"app" text NOT NULL,
	"address" text,
	"keys" text,
	"tries" integer DEFAULT 0 NOT NULL,
	"next_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "connected" ADD CONSTRAINT "connected_owner_people_id_fk" FOREIGN KEY ("owner") REFERENCES "public"."people"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "connected_owner_n" ON "connected" USING btree ("owner","n");--> statement-breakpoint
CREATE INDEX "connected_account" ON "connected" USING btree ("account");--> statement-breakpoint
CREATE INDEX "given_back_next" ON "given_back" USING btree ("next_at");--> statement-breakpoint
-- A key that nothing uses any more is written down in the same step in which it's taken away, whatever took it away.
CREATE FUNCTION "give_back"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	INSERT INTO given_back ("of", app, account)
	SELECT DISTINCT OLD.id, OLD.app, had FROM unnest(ARRAY[OLD.account, OLD.link ->> 'account']) had
	WHERE had IS NOT NULL AND NOT EXISTS (SELECT 1 FROM connected WHERE account = had OR link ->> 'account' = had);
	IF OLD.keys IS NOT NULL AND NOT EXISTS (SELECT 1 FROM connected WHERE id = OLD.id AND keys IS NOT NULL) THEN
		INSERT INTO given_back ("of", app, address, keys) VALUES (OLD.id, OLD.app, OLD.address, OLD.keys);
	END IF;
	RETURN NULL;
END $$;--> statement-breakpoint
CREATE TRIGGER "connected_give_back" AFTER UPDATE OR DELETE ON "connected" FOR EACH ROW EXECUTE FUNCTION give_back();
