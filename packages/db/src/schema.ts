import { sql } from "drizzle-orm";
import {
  bigserial,
  bigint,
  boolean,
  customType,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/* ---------------------------------------------------------------- helpers */

const tsvector = customType<{ data: string }>({
  dataType() {
    return "tsvector";
  },
});

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

const ts = (name: string) => timestamp(name, { withTimezone: true });

/* ------------------------------------------------------------------ enums */

export const companyTypeEnum = pgEnum("company_type", ["startup", "product", "service", "mnc", "unknown"]);
export const atsEnum = pgEnum("ats", ["greenhouse", "lever", "ashby", "workday", "smartrecruiters", "other"]);
export const jobStatusEnum = pgEnum("job_status", ["open", "closed", "rejected"]);
export const workplaceTypeEnum = pgEnum("workplace_type", ["onsite", "hybrid", "remote"]);
export const experienceBandEnum = pgEnum("experience_band", ["fresher", "0-2", "2-5", "5-10", "10+", "unknown"]);
export const roleCategoryEnum = pgEnum("role_category", ["tech", "semi_tech", "non_tech"]);
export const fundingStatusEnum = pgEnum("funding_status", ["pending", "accepted"]);
export const frequencyEnum = pgEnum("alert_frequency", ["instant", "daily"]);
export const crawlKindEnum = pgEnum("crawl_kind", ["jobs", "discover", "notify"]);
export const feedbackEnum = pgEnum("feedback_action", ["save", "not_relevant", "apply_click"]);

export const ATS_VALUES = atsEnum.enumValues;
export type Ats = (typeof ATS_VALUES)[number];
export type CompanyType = (typeof companyTypeEnum.enumValues)[number];
export type ExperienceBand = (typeof experienceBandEnum.enumValues)[number];
export type RoleCategory = (typeof roleCategoryEnum.enumValues)[number];
export type WorkplaceType = (typeof workplaceTypeEnum.enumValues)[number];
export type JobStatus = (typeof jobStatusEnum.enumValues)[number];

/* -------------------------------------------------------------- companies */

export const companies = pgTable(
  "companies",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    domain: text("domain"),
    careersUrl: text("careers_url"),
    logoUrl: text("logo_url"),
    hqCountry: text("hq_country"),
    indiaPresence: boolean("india_presence").notNull().default(false),
    companyType: companyTypeEnum("company_type").notNull().default("unknown"),
    companyTypeConfidence: doublePrecision("company_type_confidence").notNull().default(0),
    companyTypeEvidence: text("company_type_evidence"),
    isYc: boolean("is_yc").notNull().default(false),
    ycBatch: text("yc_batch"),
    teamSize: integer("team_size"),
    lastFundingAt: ts("last_funding_at"),
    lastFundingRound: text("last_funding_round"),
    lastFundingAmountUsd: bigint("last_funding_amount_usd", { mode: "number" }),
    isHot: boolean("is_hot").notNull().default(false),
    source: text("source").notNull().default("seed"),
    active: boolean("active").notNull().default(true),
    /** Last time the ATS detector ran for this company (unverified companies are retried weekly). */
    detectAttemptedAt: ts("detect_attempted_at"),
    detectAttempts: integer("detect_attempts").notNull().default(0),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("companies_slug_uq").on(t.slug),
    index("companies_domain_idx").on(t.domain),
    index("companies_type_idx").on(t.companyType),
    index("companies_hot_idx").on(t.isHot).where(sql`${t.isHot}`),
  ],
);

/* ------------------------------------------------------------ company_ats */

/** Tenant config: greenhouse/lever/ashby use `slug`; workday uses host+tenant+site. */
export type AtsConfig = {
  slug?: string;
  host?: string; // workday: e.g. "nvidia.wd5.myworkdayjobs.com"
  tenant?: string;
  site?: string;
  [k: string]: unknown;
};

export const companyAts = pgTable(
  "company_ats",
  {
    id: serial("id").primaryKey(),
    companyId: integer("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    ats: atsEnum("ats").notNull(),
    atsSlug: text("ats_slug").notNull(),
    config: jsonb("config").$type<AtsConfig>().notNull().default({}),
    isPrimary: boolean("is_primary").notNull().default(true),
    active: boolean("active").notNull().default(true),
    verifiedAt: ts("verified_at"),
    lastAttemptAt: ts("last_attempt_at"),
    lastSuccessAt: ts("last_success_at"),
    consecutiveFailures: integer("consecutive_failures").notNull().default(0),
    lastError: text("last_error"),
    lastJobCount: integer("last_job_count"),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("company_ats_ats_slug_uq").on(t.ats, t.atsSlug),
    uniqueIndex("company_ats_primary_uq").on(t.companyId).where(sql`${t.isPrimary}`),
    index("company_ats_company_idx").on(t.companyId),
  ],
);

/* ------------------------------------------------------------------- jobs */

export const jobs = pgTable(
  "jobs",
  {
    id: serial("id").primaryKey(),
    companyId: integer("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    ats: atsEnum("ats").notNull(),
    externalId: text("external_id").notNull(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    titleNormalized: text("title_normalized").notNull(),
    descriptionText: text("description_text"),
    applyUrl: text("apply_url").notNull(),
    locations: text("locations").array().notNull().default(sql`'{}'::text[]`),
    cityNormalized: text("city_normalized").array().notNull().default(sql`'{}'::text[]`),
    country: text("country"),
    isRemote: boolean("is_remote").notNull().default(false),
    workplaceType: workplaceTypeEnum("workplace_type"),
    employmentType: text("employment_type"),
    department: text("department"),
    experienceMin: integer("experience_min"),
    experienceMax: integer("experience_max"),
    experienceBand: experienceBandEnum("experience_band").notNull().default("unknown"),
    isFresherFriendly: boolean("is_fresher_friendly").notNull().default(false),
    roleCategory: roleCategoryEnum("role_category").notNull().default("non_tech"),
    roleFamily: text("role_family").notNull().default("other"),
    skills: text("skills").array().notNull().default(sql`'{}'::text[]`),
    salaryMinInr: integer("salary_min_inr"),
    salaryMaxInr: integer("salary_max_inr"),
    salaryText: text("salary_text"),
    postedAt: ts("posted_at"),
    /** When Job95 first saw this job. NEVER overwrite. */
    firstSeenAt: ts("first_seen_at").notNull().defaultNow(),
    lastSeenAt: ts("last_seen_at").notNull().defaultNow(),
    /** Consecutive successful crawls in which this job was missing from the feed. */
    missCount: integer("miss_count").notNull().default(0),
    closedAt: ts("closed_at"),
    status: jobStatusEnum("status").notNull().default("open"),
    rejectReason: text("reject_reason"),
    duplicateOfId: integer("duplicate_of_id"),
    contentHash: text("content_hash").notNull(),
    searchVector: tsvector("search_vector"),
    postedToChannelAt: ts("posted_to_channel_at"),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("jobs_source_uq").on(t.companyId, t.ats, t.externalId),
    uniqueIndex("jobs_slug_uq").on(t.slug),
    index("jobs_status_first_seen_idx").on(t.status, t.firstSeenAt.desc(), t.id.desc()),
    index("jobs_company_status_idx").on(t.companyId, t.status),
    index("jobs_search_idx").using("gin", t.searchVector),
    index("jobs_city_idx").using("gin", t.cityNormalized),
    index("jobs_skills_idx").using("gin", t.skills),
    index("jobs_filter_idx").on(t.roleCategory, t.experienceBand, t.firstSeenAt.desc()),
    index("jobs_unposted_idx").on(t.firstSeenAt).where(sql`${t.postedToChannelAt} is null and ${t.status} = 'open'`),
    index("jobs_closed_at_idx").on(t.closedAt).where(sql`${t.closedAt} is not null`),
  ],
);

/* --------------------------------------------------------- funding_events */

export const fundingEvents = pgTable(
  "funding_events",
  {
    id: serial("id").primaryKey(),
    companyId: integer("company_id").references(() => companies.id, { onDelete: "set null" }),
    companyNameRaw: text("company_name_raw").notNull(),
    round: text("round"),
    amountUsd: bigint("amount_usd", { mode: "number" }),
    amountText: text("amount_text"),
    investors: text("investors").array().notNull().default(sql`'{}'::text[]`),
    announcedAt: ts("announced_at"),
    sourceUrls: text("source_urls").array().notNull().default(sql`'{}'::text[]`),
    sourceCount: integer("source_count").notNull().default(1),
    confidence: doublePrecision("confidence").notNull().default(0),
    status: fundingStatusEnum("status").notNull().default("pending"),
    dedupeKey: text("dedupe_key").notNull(),
    ...timestamps,
  },
  (t) => [
    index("funding_dedupe_idx").on(t.dedupeKey),
    index("funding_company_idx").on(t.companyId),
    index("funding_announced_idx").on(t.announcedAt.desc()),
  ],
);

/* ------------------------------------------------------------ subscribers */

export type SubscriberFilters = {
  role_categories?: RoleCategory[];
  role_families?: string[];
  /** Experience levels (see levels.ts); older subscribers may still have coarse bands like "0-2". */
  experience_bands?: string[];
  cities?: string[];
  remote_ok?: boolean;
  company_types?: CompanyType[];
  only_hot?: boolean;
  only_yc?: boolean;
};

export const subscribers = pgTable(
  "subscribers",
  {
    id: serial("id").primaryKey(),
    telegramUserId: bigint("telegram_user_id", { mode: "number" }).notNull(),
    telegramUsername: text("telegram_username"),
    firstName: text("first_name"),
    filters: jsonb("filters").$type<SubscriberFilters>().notNull().default({}),
    frequency: frequencyEnum("frequency").notNull().default("instant"),
    paused: boolean("paused").notNull().default(false),
    setupStep: text("setup_step"),
    consentAt: ts("consent_at"),
    lastAlertAt: ts("last_alert_at"),
    ...timestamps,
  },
  (t) => [uniqueIndex("subscribers_tg_uq").on(t.telegramUserId)],
);

/* ------------------------------------------------------------ alerts_sent */

export const alertsSent = pgTable(
  "alerts_sent",
  {
    subscriberId: integer("subscriber_id")
      .notNull()
      .references(() => subscribers.id, { onDelete: "cascade" }),
    jobId: integer("job_id")
      .notNull()
      .references(() => jobs.id, { onDelete: "cascade" }),
    sentAt: ts("sent_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.subscriberId, t.jobId] })],
);

/* ----------------------------------------------------------- job_feedback */

export const jobFeedback = pgTable(
  "job_feedback",
  {
    subscriberId: integer("subscriber_id")
      .notNull()
      .references(() => subscribers.id, { onDelete: "cascade" }),
    jobId: integer("job_id")
      .notNull()
      .references(() => jobs.id, { onDelete: "cascade" }),
    action: feedbackEnum("action").notNull(),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.subscriberId, t.jobId, t.action] })],
);

/* ------------------------------------------------------------- crawl_runs */

export type CrawlStats = Record<string, number | string>;
export type CrawlError = { scope: string; message: string };

export const crawlRuns = pgTable(
  "crawl_runs",
  {
    id: serial("id").primaryKey(),
    kind: crawlKindEnum("kind").notNull(),
    startedAt: ts("started_at").notNull().defaultNow(),
    finishedAt: ts("finished_at"),
    stats: jsonb("stats").$type<CrawlStats>().notNull().default({}),
    errors: jsonb("errors").$type<CrawlError[]>().notNull().default([]),
  },
  (t) => [index("crawl_runs_kind_started_idx").on(t.kind, t.startedAt.desc())],
);

/* ------------------------------------------------------------ analytics */

/**
 * First-party, privacy-friendly analytics. No cookies, no raw IPs: `visitor` is a hash of
 * (daily salt + IP + user agent), so it can't be linked across days or back to a person.
 */
export const analyticsEvents = pgTable(
  "analytics_events",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    ts: ts("ts").notNull().defaultNow(),
    /** pageview | apply | save | share | search */
    type: text("type").notNull(),
    path: text("path").notNull(),
    refHost: text("ref_host"),
    device: text("device"),
    country: text("country"),
    visitor: text("visitor").notNull(),
    jobSlug: text("job_slug"),
    meta: jsonb("meta").$type<Record<string, string>>().notNull().default({}),
  },
  (t) => [index("analytics_ts_idx").on(t.ts), index("analytics_type_ts_idx").on(t.type, t.ts)],
);

/* ---------------------------------------------------------------- types */

export type Company = typeof companies.$inferSelect;
export type NewCompany = typeof companies.$inferInsert;
export type CompanyAts = typeof companyAts.$inferSelect;
export type Job = typeof jobs.$inferSelect;
export type NewJob = typeof jobs.$inferInsert;
export type Subscriber = typeof subscribers.$inferSelect;
export type FundingEvent = typeof fundingEvents.$inferSelect;
