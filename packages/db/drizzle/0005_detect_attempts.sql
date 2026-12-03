ALTER TABLE "companies" ADD COLUMN IF NOT EXISTS "detect_attempted_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "companies" ADD COLUMN IF NOT EXISTS "detect_attempts" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "companies_detect_idx" ON "companies" ("detect_attempted_at") WHERE NOT "active";
