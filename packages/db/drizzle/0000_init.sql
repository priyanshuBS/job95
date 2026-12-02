CREATE TYPE "public"."ats" AS ENUM('greenhouse', 'lever', 'ashby', 'workday', 'smartrecruiters', 'other');--> statement-breakpoint
CREATE TYPE "public"."company_type" AS ENUM('startup', 'product', 'service', 'mnc', 'unknown');--> statement-breakpoint
CREATE TYPE "public"."crawl_kind" AS ENUM('jobs', 'discover', 'notify');--> statement-breakpoint
CREATE TYPE "public"."experience_band" AS ENUM('fresher', '0-2', '2-5', '5-10', '10+', 'unknown');--> statement-breakpoint
CREATE TYPE "public"."feedback_action" AS ENUM('save', 'not_relevant', 'apply_click');--> statement-breakpoint
CREATE TYPE "public"."alert_frequency" AS ENUM('instant', 'daily');--> statement-breakpoint
CREATE TYPE "public"."funding_status" AS ENUM('pending', 'accepted');--> statement-breakpoint
CREATE TYPE "public"."job_status" AS ENUM('open', 'closed', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."role_category" AS ENUM('tech', 'semi_tech', 'non_tech');--> statement-breakpoint
CREATE TYPE "public"."workplace_type" AS ENUM('onsite', 'hybrid', 'remote');--> statement-breakpoint
CREATE TABLE "alerts_sent" (
	"subscriber_id" integer NOT NULL,
	"job_id" integer NOT NULL,
	"sent_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "alerts_sent_subscriber_id_job_id_pk" PRIMARY KEY("subscriber_id","job_id")
);
--> statement-breakpoint
CREATE TABLE "companies" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"domain" text,
	"careers_url" text,
	"logo_url" text,
	"hq_country" text,
	"india_presence" boolean DEFAULT false NOT NULL,
	"company_type" "company_type" DEFAULT 'unknown' NOT NULL,
	"company_type_confidence" double precision DEFAULT 0 NOT NULL,
	"company_type_evidence" text,
	"is_yc" boolean DEFAULT false NOT NULL,
	"yc_batch" text,
	"team_size" integer,
	"last_funding_at" timestamp with time zone,
	"last_funding_round" text,
	"last_funding_amount_usd" bigint,
	"is_hot" boolean DEFAULT false NOT NULL,
	"source" text DEFAULT 'seed' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "company_ats" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer NOT NULL,
	"ats" "ats" NOT NULL,
	"ats_slug" text NOT NULL,
	"config" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"is_primary" boolean DEFAULT true NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"verified_at" timestamp with time zone,
	"last_attempt_at" timestamp with time zone,
	"last_success_at" timestamp with time zone,
	"consecutive_failures" integer DEFAULT 0 NOT NULL,
	"last_error" text,
	"last_job_count" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "crawl_runs" (
	"id" serial PRIMARY KEY NOT NULL,
	"kind" "crawl_kind" NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"stats" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"errors" jsonb DEFAULT '[]'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "funding_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer,
	"company_name_raw" text NOT NULL,
	"round" text,
	"amount_usd" bigint,
	"amount_text" text,
	"investors" text[] DEFAULT '{}'::text[] NOT NULL,
	"announced_at" timestamp with time zone,
	"source_urls" text[] DEFAULT '{}'::text[] NOT NULL,
	"source_count" integer DEFAULT 1 NOT NULL,
	"confidence" double precision DEFAULT 0 NOT NULL,
	"status" "funding_status" DEFAULT 'pending' NOT NULL,
	"dedupe_key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_feedback" (
	"subscriber_id" integer NOT NULL,
	"job_id" integer NOT NULL,
	"action" "feedback_action" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "job_feedback_subscriber_id_job_id_action_pk" PRIMARY KEY("subscriber_id","job_id","action")
);
--> statement-breakpoint
CREATE TABLE "jobs" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer NOT NULL,
	"ats" "ats" NOT NULL,
	"external_id" text NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"title_normalized" text NOT NULL,
	"description_text" text,
	"apply_url" text NOT NULL,
	"locations" text[] DEFAULT '{}'::text[] NOT NULL,
	"city_normalized" text[] DEFAULT '{}'::text[] NOT NULL,
	"country" text,
	"is_remote" boolean DEFAULT false NOT NULL,
	"workplace_type" "workplace_type",
	"employment_type" text,
	"department" text,
	"experience_min" integer,
	"experience_max" integer,
	"experience_band" "experience_band" DEFAULT 'unknown' NOT NULL,
	"is_fresher_friendly" boolean DEFAULT false NOT NULL,
	"role_category" "role_category" DEFAULT 'non_tech' NOT NULL,
	"role_family" text DEFAULT 'other' NOT NULL,
	"skills" text[] DEFAULT '{}'::text[] NOT NULL,
	"salary_min_inr" integer,
	"salary_max_inr" integer,
	"salary_text" text,
	"posted_at" timestamp with time zone,
	"first_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"miss_count" integer DEFAULT 0 NOT NULL,
	"closed_at" timestamp with time zone,
	"status" "job_status" DEFAULT 'open' NOT NULL,
	"reject_reason" text,
	"duplicate_of_id" integer,
	"content_hash" text NOT NULL,
	"search_vector" "tsvector",
	"posted_to_channel_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "subscribers" (
	"id" serial PRIMARY KEY NOT NULL,
	"telegram_user_id" bigint NOT NULL,
	"telegram_username" text,
	"first_name" text,
	"filters" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"frequency" "alert_frequency" DEFAULT 'instant' NOT NULL,
	"paused" boolean DEFAULT false NOT NULL,
	"setup_step" text,
	"consent_at" timestamp with time zone,
	"last_alert_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "alerts_sent" ADD CONSTRAINT "alerts_sent_subscriber_id_subscribers_id_fk" FOREIGN KEY ("subscriber_id") REFERENCES "public"."subscribers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "alerts_sent" ADD CONSTRAINT "alerts_sent_job_id_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."jobs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "company_ats" ADD CONSTRAINT "company_ats_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "funding_events" ADD CONSTRAINT "funding_events_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_feedback" ADD CONSTRAINT "job_feedback_subscriber_id_subscribers_id_fk" FOREIGN KEY ("subscriber_id") REFERENCES "public"."subscribers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_feedback" ADD CONSTRAINT "job_feedback_job_id_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."jobs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "companies_slug_uq" ON "companies" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "companies_domain_idx" ON "companies" USING btree ("domain");--> statement-breakpoint
CREATE INDEX "companies_type_idx" ON "companies" USING btree ("company_type");--> statement-breakpoint
CREATE INDEX "companies_hot_idx" ON "companies" USING btree ("is_hot") WHERE "companies"."is_hot";--> statement-breakpoint
CREATE UNIQUE INDEX "company_ats_ats_slug_uq" ON "company_ats" USING btree ("ats","ats_slug");--> statement-breakpoint
CREATE UNIQUE INDEX "company_ats_primary_uq" ON "company_ats" USING btree ("company_id") WHERE "company_ats"."is_primary";--> statement-breakpoint
CREATE INDEX "company_ats_company_idx" ON "company_ats" USING btree ("company_id");--> statement-breakpoint
CREATE INDEX "crawl_runs_kind_started_idx" ON "crawl_runs" USING btree ("kind","started_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "funding_dedupe_idx" ON "funding_events" USING btree ("dedupe_key");--> statement-breakpoint
CREATE INDEX "funding_company_idx" ON "funding_events" USING btree ("company_id");--> statement-breakpoint
CREATE INDEX "funding_announced_idx" ON "funding_events" USING btree ("announced_at" DESC NULLS LAST);--> statement-breakpoint
CREATE UNIQUE INDEX "jobs_source_uq" ON "jobs" USING btree ("company_id","ats","external_id");--> statement-breakpoint
CREATE UNIQUE INDEX "jobs_slug_uq" ON "jobs" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "jobs_status_first_seen_idx" ON "jobs" USING btree ("status","first_seen_at" DESC NULLS LAST,"id" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "jobs_company_status_idx" ON "jobs" USING btree ("company_id","status");--> statement-breakpoint
CREATE INDEX "jobs_search_idx" ON "jobs" USING gin ("search_vector");--> statement-breakpoint
CREATE INDEX "jobs_city_idx" ON "jobs" USING gin ("city_normalized");--> statement-breakpoint
CREATE INDEX "jobs_skills_idx" ON "jobs" USING gin ("skills");--> statement-breakpoint
CREATE INDEX "jobs_filter_idx" ON "jobs" USING btree ("role_category","experience_band","first_seen_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "jobs_unposted_idx" ON "jobs" USING btree ("first_seen_at") WHERE "jobs"."posted_to_channel_at" is null and "jobs"."status" = 'open';--> statement-breakpoint
CREATE INDEX "jobs_closed_at_idx" ON "jobs" USING btree ("closed_at") WHERE "jobs"."closed_at" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "subscribers_tg_uq" ON "subscribers" USING btree ("telegram_user_id");