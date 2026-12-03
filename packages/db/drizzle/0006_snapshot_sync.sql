-- Snapshot sync for 0005 (hand-written); a no-op on databases that already ran 0005.
ALTER TABLE "companies" ADD COLUMN IF NOT EXISTS "detect_attempted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "companies" ADD COLUMN IF NOT EXISTS "detect_attempts" integer DEFAULT 0 NOT NULL;