import "server-only";
import { jobSnippet } from "@job95/core";
import { getHttpDb } from "@job95/db/http";
import { EXP_FILTER_VALUES, expCondition, type ExpFilter } from "@job95/db/levels";
import { companies, crawlRuns, fundingEvents, jobs, type CompanyType, type RoleCategory } from "@job95/db/schema";
import { and, desc, eq, inArray, ne, or, sql, type SQL } from "drizzle-orm";
import { unstable_cache } from "next/cache";

/* ------------------------------------------------------------ URL params */

export const POSTED_WINDOWS = { "6h": 6, "24h": 24, "3d": 72, "7d": 168 } as const;
export type PostedWindow = keyof typeof POSTED_WINDOWS;

export type ListParams = {
  q?: string;
  cat?: RoleCategory | "all";
  fam?: string;
  exp?: ExpFilter;
  city?: string;
  remote?: boolean;
  type?: CompanyType;
  yc?: boolean;
  funded?: boolean;
  posted?: PostedWindow;
  cursor?: string;
};

type RawParams = Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
const pick = <T extends string>(v: string | undefined, allowed: readonly T[]) => (v && (allowed as readonly string[]).includes(v) ? (v as T) : undefined);

export const CATEGORY_VALUES = ["tech", "semi_tech", "non_tech", "all"] as const;
export const EXP_VALUES = EXP_FILTER_VALUES;
export const TYPE_VALUES = ["startup", "product", "service", "mnc"] as const;
export const FAMILY_VALUES = ["swe", "frontend", "backend", "fullstack", "mobile", "data", "ml", "devops", "qa", "security", "embedded", "product", "design", "analyst", "support", "sales_eng", "tech_writer", "it_support", "implementation"] as const;
export const NCR = ["delhi", "gurugram", "noida"];

export function parseParams(sp: RawParams): ListParams {
  const q = one(sp.q)?.slice(0, 100);
  const rawCity = one(sp.city)?.toLowerCase().replace(/[^a-z-]/g, "");
  // The home search's "Where" menu offers "Remote" next to cities.
  const city = rawCity === "remote" ? undefined : rawCity;
  return {
    q,
    cat: pick(one(sp.cat), CATEGORY_VALUES),
    fam: pick(one(sp.fam), FAMILY_VALUES),
    exp: pick(one(sp.exp), EXP_VALUES),
    city: city || undefined,
    remote: one(sp.remote) === "1" || rawCity === "remote",
    type: pick(one(sp.type), TYPE_VALUES),
    yc: one(sp.yc) === "1",
    funded: one(sp.funded) === "1",
    posted: pick(one(sp.posted), Object.keys(POSTED_WINDOWS) as PostedWindow[]),
    cursor: one(sp.cursor),
  };
}

/** Serialise params back to a query string (drops empty values). */
export function toQuery(p: ListParams, overrides: Partial<Record<keyof ListParams, string | boolean | undefined>> = {}): string {
  const merged: Record<string, unknown> = { ...p, ...overrides };
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(merged)) {
    if (v === undefined || v === false || v === "") continue;
    qs.set(k, v === true ? "1" : String(v));
  }
  const s = qs.toString();
  return s ? `?${s}` : "";
}

/* ---------------------------------------------------------------- cursor */

/**
 * Cursor = Postgres' own microsecond timestamp text + id. (A JS Date only keeps milliseconds,
 * which made the last row of a page reappear on the next one.)
 */
const CURSOR_TS = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/;
/**
 * Freshness = the earlier of "Job95 found it" and "employer says it was posted".
 * A 14-month-old posting at a newly added company must not look new. Indexed (jobs_fresh_idx).
 */
export const freshExpr = sql`least(${jobs.firstSeenAt}, coalesce(${jobs.postedAt}, ${jobs.firstSeenAt}))`;
export const cursorTsColumn = sql<string>`to_char(${freshExpr} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;

function encodeCursor(tsText: string, id: number) {
  return Buffer.from(`${tsText}|${id}`).toString("base64url");
}
export function decodeCursor(c: string | undefined): { ts: string; id: number } | null {
  if (!c) return null;
  try {
    const [ts, id] = Buffer.from(c, "base64url").toString().split("|");
    const n = Number(id);
    return ts && CURSOR_TS.test(ts) && Number.isInteger(n) ? { ts, id: n } : null;
  } catch {
    return null;
  }
}

/* ----------------------------------------------------------------- jobs */

export const jobListColumns = {
  id: jobs.id,
  slug: jobs.slug,
  title: jobs.title,
  applyUrl: jobs.applyUrl,
  cityNormalized: jobs.cityNormalized,
  isRemote: jobs.isRemote,
  workplaceType: jobs.workplaceType,
  experienceMin: jobs.experienceMin,
  experienceMax: jobs.experienceMax,
  experienceBand: jobs.experienceBand,
  isFresherFriendly: jobs.isFresherFriendly,
  roleCategory: jobs.roleCategory,
  roleFamily: jobs.roleFamily,
  salaryMinInr: jobs.salaryMinInr,
  salaryMaxInr: jobs.salaryMaxInr,
  firstSeenAt: jobs.firstSeenAt,
  postedAt: jobs.postedAt,
  status: jobs.status,
  companyName: companies.name,
  companySlug: companies.slug,
  companyType: companies.companyType,
  logoUrl: companies.logoUrl,
  isYc: companies.isYc,
  isHot: companies.isHot,
  ycBatch: companies.ycBatch,
  skills: jobs.skills,
  employmentType: jobs.employmentType,
  /** First 1,500 chars are plenty for the card summary. */
  descHead: sql<string | null>`left(${jobs.descriptionText}, 1500)`,
};

type JobRow = typeof jobs.$inferSelect;
type CompanyRow = typeof companies.$inferSelect;
export type JobListItem = Pick<
  JobRow,
  | "id" | "slug" | "title" | "applyUrl" | "cityNormalized" | "isRemote" | "workplaceType" | "experienceMin" | "experienceMax"
  | "experienceBand" | "isFresherFriendly" | "roleCategory" | "roleFamily" | "salaryMinInr" | "salaryMaxInr" | "firstSeenAt"
  | "postedAt" | "status" | "skills" | "employmentType"
> & {
  companyName: CompanyRow["name"];
  companySlug: CompanyRow["slug"];
  companyType: CompanyRow["companyType"];
  logoUrl: CompanyRow["logoUrl"];
  isYc: CompanyRow["isYc"];
  isHot: CompanyRow["isHot"];
  ycBatch: CompanyRow["ycBatch"];
  /** Short "what you'll do" summary (jobSnippet). */
  snippet: string | null;
};

function normalizeDates<T extends { firstSeenAt: unknown; postedAt: unknown }>(r: T): T {
  const d = (v: unknown) => (v instanceof Date ? v : v ? new Date(String(v)) : null);
  return { ...r, firstSeenAt: d(r.firstSeenAt) ?? new Date(), postedAt: d(r.postedAt) };
}

/** Row from jobListColumns → JobListItem (dates normalised, summary derived, raw text dropped). */
function toListItem<T extends { firstSeenAt: unknown; postedAt: unknown; descHead: string | null }>(r: T) {
  const { descHead, ...rest } = normalizeDates(r);
  return { ...rest, snippet: jobSnippet(descHead, 180) };
}

/**
 * Lists show jobs posted in the last LIST_MAX_AGE_DAYS. Older postings that are technically still
 * open look stale to visitors; they stay reachable from company pages and search engines.
 */
export const LIST_MAX_AGE_DAYS = 60;
const recentEnough = sql`least(${jobs.firstSeenAt}, coalesce(${jobs.postedAt}, ${jobs.firstSeenAt})) > now() - make_interval(days => ${LIST_MAX_AGE_DAYS})`;

export function listConditions(p: ListParams): SQL[] {
  const c: SQL[] = [eq(jobs.status, "open")];
  if (!p.posted) c.push(recentEnough);
  if (!p.cat) c.push(inArray(jobs.roleCategory, ["tech", "semi_tech"]));
  else if (p.cat !== "all") c.push(eq(jobs.roleCategory, p.cat));
  if (p.fam) c.push(eq(jobs.roleFamily, p.fam));
  if (p.exp) c.push(expCondition(p.exp));
  if (p.city) {
    const cities = p.city === "ncr" ? NCR : [p.city];
    const cityCond = sql`${jobs.cityNormalized} && array[${sql.join(cities.map((x) => sql`${x}`), sql`, `)}]::text[]`;
    c.push(p.remote ? (or(cityCond, eq(jobs.isRemote, true)) as SQL) : cityCond);
  } else if (p.remote) c.push(eq(jobs.isRemote, true));
  if (p.type) c.push(eq(companies.companyType, p.type));
  if (p.yc) c.push(eq(companies.isYc, true));
  if (p.funded) c.push(eq(companies.isHot, true));
  if (p.posted) c.push(sql`${freshExpr} > ${new Date(Date.now() - POSTED_WINDOWS[p.posted] * 3_600_000)}`);
  if (p.q) c.push(sql`${jobs.searchVector} @@ websearch_to_tsquery('english', ${p.q})`);
  return c;
}

export async function listJobs(p: ListParams, limit = 20): Promise<{ jobs: JobListItem[]; nextCursor: string | null }> {
  const db = getHttpDb();
  const conds = listConditions(p);
  const cur = decodeCursor(p.cursor);
  if (cur) conds.push(sql`(${freshExpr}, ${jobs.id}) < (${cur.ts}::timestamptz, ${cur.id})`);
  const rows = (
    await db
      .select({ ...jobListColumns, cursorTs: cursorTsColumn })
      .from(jobs)
      .innerJoin(companies, eq(companies.id, jobs.companyId))
      .where(and(...conds))
      .orderBy(desc(freshExpr), desc(jobs.id))
      .limit(limit + 1)
  ).map(toListItem);
  const page = rows.slice(0, limit);
  const last = page[page.length - 1];
  return {
    jobs: page.map(({ cursorTs: _c, ...j }) => j),
    nextCursor: rows.length > limit && last ? encodeCursor(last.cursorTs, last.id) : null,
  };
}

/** Total matching jobs (for the result count). */
export async function countJobs(p: ListParams): Promise<number> {
  const db = getHttpDb();
  const [r] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(jobs)
    .innerJoin(companies, eq(companies.id, jobs.companyId))
    .where(and(...listConditions(p)));
  return Number(r?.n ?? 0);
}

export async function getJob(slug: string) {
  const db = getHttpDb();
  const [row] = await db
    .select({
      ...jobListColumns,
      descriptionText: jobs.descriptionText,
      locations: jobs.locations,
      employmentType: jobs.employmentType,
      department: jobs.department,
      skills: jobs.skills,
      closedAt: jobs.closedAt,
      lastSeenAt: jobs.lastSeenAt,
      companyId: companies.id,
      companyDomain: companies.domain,
      companyCareersUrl: companies.careersUrl,
      ycBatch: companies.ycBatch,
      lastFundingRound: companies.lastFundingRound,
      lastFundingAt: companies.lastFundingAt,
    })
    .from(jobs)
    .innerJoin(companies, eq(companies.id, jobs.companyId))
    .where(and(eq(jobs.slug, slug), ne(jobs.status, "rejected")))
    .limit(1);
  if (!row) return null;
  const d = (v: unknown) => (v instanceof Date ? v : v ? new Date(String(v)) : null);
  return {
    ...normalizeDates(row),
    snippet: jobSnippet(row.descriptionText, 220),
    closedAt: d(row.closedAt),
    lastSeenAt: d(row.lastSeenAt) ?? new Date(),
    lastFundingAt: d(row.lastFundingAt),
  };
}
export type JobDetail = NonNullable<Awaited<ReturnType<typeof getJob>>>;

export async function similarJobs(job: JobDetail, limit = 6): Promise<JobListItem[]> {
  const db = getHttpDb();
  const rows = await db
    .select(jobListColumns)
    .from(jobs)
    .innerJoin(companies, eq(companies.id, jobs.companyId))
    .where(and(eq(jobs.status, "open"), recentEnough, eq(jobs.roleFamily, job.roleFamily), ne(jobs.id, job.id)))
    .orderBy(
      desc(sql`(${jobs.cityNormalized} && ${sql`array[${sql.join((job.cityNormalized.length ? job.cityNormalized : ["_"]).map((c) => sql`${c}`), sql`, `)}]::text[]`})`),
      desc(sql`(${jobs.experienceBand} = ${job.experienceBand})`),
      desc(freshExpr),
    )
    .limit(limit);
  return rows.map(toListItem);
}

/* ------------------------------------------------------------- companies */

export async function getCompany(slug: string) {
  const db = getHttpDb();
  const [c] = await db.select().from(companies).where(eq(companies.slug, slug)).limit(1);
  if (!c) return null;
  const open = (
    await db
      .select(jobListColumns)
      .from(jobs)
      .innerJoin(companies, eq(companies.id, jobs.companyId))
      .where(and(eq(jobs.companyId, c.id), eq(jobs.status, "open")))
      .orderBy(desc(freshExpr))
      .limit(100)
  ).map(toListItem);
  const funding = await db
    .select()
    .from(fundingEvents)
    .where(and(eq(fundingEvents.companyId, c.id), eq(fundingEvents.status, "accepted")))
    .orderBy(desc(fundingEvents.announcedAt))
    .limit(5);
  return { company: c, jobs: open, funding };
}

export async function hotCompanies(limit = 60) {
  const db = getHttpDb();
  return db
    .select({
      name: companies.name,
      slug: companies.slug,
      logoUrl: companies.logoUrl,
      companyType: companies.companyType,
      isYc: companies.isYc,
      ycBatch: companies.ycBatch,
      lastFundingRound: companies.lastFundingRound,
      lastFundingAmountUsd: companies.lastFundingAmountUsd,
      lastFundingAt: companies.lastFundingAt,
      openJobs: sql<number>`(select count(*)::int from jobs j where j.company_id = ${companies.id} and j.status = 'open' and j.role_category <> 'non_tech')`,
    })
    .from(companies)
    .where(and(eq(companies.isHot, true), eq(companies.active, true)))
    .orderBy(desc(companies.lastFundingAt))
    .limit(limit);
}

/* --------------------------------------------------------------- counters */

export const getCounters = unstable_cache(
  async () => {
    const db = getHttpDb();
    const [r] = await db
      .select({
        today: sql<number>`(select count(*)::int from jobs where status = 'open' and role_category <> 'non_tech' and least(first_seen_at, coalesce(posted_at, first_seen_at)) > now() - interval '24 hours')`,
        open: sql<number>`(select count(*)::int from jobs where status = 'open' and role_category <> 'non_tech' and least(first_seen_at, coalesce(posted_at, first_seen_at)) > now() - interval '60 days')`,
        companies: sql<number>`(select count(*)::int from companies where active)`,
        lastCrawl: sql<string | null>`(select max(finished_at)::text from crawl_runs where kind = 'jobs')`,
      })
      .from(sql`(select 1) as x`);
    return { today: Number(r?.today ?? 0), open: Number(r?.open ?? 0), companies: Number(r?.companies ?? 0), lastCrawl: r?.lastCrawl ?? null };
  },
  ["counters"],
  { revalidate: 600 },
);

export async function health() {
  const db = getHttpDb();
  const started = Date.now();
  const [r] = await db
    .select({ finishedAt: crawlRuns.finishedAt, stats: crawlRuns.stats })
    .from(crawlRuns)
    .where(eq(crawlRuns.kind, "jobs"))
    .orderBy(desc(crawlRuns.id))
    .limit(1);
  return { dbMs: Date.now() - started, lastCrawl: r ?? null };
}

/* ---------------------------------------------------------------- sitemap */

export async function sitemapJobs(offset: number, limit: number) {
  const db = getHttpDb();
  return db
    .select({ slug: jobs.slug, updatedAt: jobs.updatedAt })
    .from(jobs)
    .where(eq(jobs.status, "open"))
    .orderBy(jobs.id)
    .offset(offset)
    .limit(limit);
}

export async function sitemapCounts() {
  const db = getHttpDb();
  const [r] = await db
    .select({ jobs: sql<number>`(select count(*)::int from jobs where status = 'open')` })
    .from(sql`(select 1) as x`);
  return { jobs: Number(r?.jobs ?? 0) };
}

export async function sitemapCompanies() {
  const db = getHttpDb();
  return db
    .select({ slug: companies.slug, updatedAt: companies.updatedAt })
    .from(companies)
    .where(and(eq(companies.active, true), sql`exists (select 1 from jobs j where j.company_id = ${companies.id} and j.status = 'open')`));
}

/* ------------------------------------------------------------ home page */

const OPEN_TECH = sql`${jobs.status} = 'open' and ${jobs.roleCategory} <> 'non_tech' and ${recentEnough}`;

/** Open jobs per role family (for the "Explore by role" tiles). Cached 10 min. */
export const getRoleCounts = unstable_cache(
  async () => {
    const db = getHttpDb();
    const rows = await db
      .select({ fam: jobs.roleFamily, n: sql<number>`count(*)::int`, fresh: sql<number>`count(*) filter (where ${freshExpr} > now() - interval '7 days')::int` })
      .from(jobs)
      .where(OPEN_TECH)
      .groupBy(jobs.roleFamily);
    return Object.fromEntries(rows.map((r) => [r.fam, { n: Number(r.n), fresh: Number(r.fresh) }])) as Record<string, { n: number; fresh: number }>;
  },
  ["role-counts"],
  { revalidate: 600 },
);

const LEVEL_KEYS = ["fresher", "0-1", "1-2", "2-3", "3-4", "early"] as const;

/** Open jobs per city, plus remote, fresher and early-career level counts. Cached 10 min. */
export const getHomeCounts = unstable_cache(
  async () => {
    const db = getHttpDb();
    const cities = await db
      .select({ city: sql<string>`unnest(${jobs.cityNormalized})`, n: sql<number>`count(*)::int` })
      .from(jobs)
      .where(OPEN_TECH)
      .groupBy(sql`1`)
      .orderBy(sql`2 desc`)
      .limit(10);
    const [r] = await db
      .select({
        remote: sql<number>`count(*) filter (where ${jobs.isRemote})::int`,
        freshers: sql<number>`count(*) filter (where ${expCondition("0-1")})::int`,
        ...Object.fromEntries(LEVEL_KEYS.map((l) => [`lv_${l}`, sql<number>`count(*) filter (where ${expCondition(l)})::int`])),
      })
      .from(jobs)
      .where(OPEN_TECH);
    const row = (r ?? {}) as Record<string, unknown>;
    const levels = Object.fromEntries(LEVEL_KEYS.map((l) => [l, Number(row[`lv_${l}`] ?? 0)])) as Record<(typeof LEVEL_KEYS)[number], number>;
    return { cities: cities.map((c) => ({ city: c.city, n: Number(c.n) })), remote: Number(r?.remote ?? 0), freshers: Number(r?.freshers ?? 0), levels };
  },
  ["home-counts-v2"],
  { revalidate: 600 },
);

/** Jobs by slug, for the visitor's saved list (open or closed, never rejected). */
export async function jobsBySlugs(slugs: string[]): Promise<JobListItem[]> {
  const clean = [...new Set(slugs.filter((s) => /^[a-z0-9-]{3,120}$/.test(s)))].slice(0, 50);
  if (!clean.length) return [];
  const db = getHttpDb();
  const rows = await db
    .select(jobListColumns)
    .from(jobs)
    .innerJoin(companies, eq(companies.id, jobs.companyId))
    .where(and(inArray(jobs.slug, clean), ne(jobs.status, "rejected")))
    .limit(50);
  return rows.map(toListItem);
}

/** Accepted funding rounds from the last `days` days, newest first, with job counts where we track the company. */
export async function fundingNews(limit = 12, days = 60) {
  const db = getHttpDb();
  const rows = await db
    .select({
      id: fundingEvents.id,
      company: fundingEvents.companyNameRaw,
      round: fundingEvents.round,
      amountUsd: fundingEvents.amountUsd,
      investors: fundingEvents.investors,
      announcedAt: fundingEvents.announcedAt,
      sources: fundingEvents.sourceCount,
      sourceUrls: fundingEvents.sourceUrls,
      companySlug: companies.slug,
      logoUrl: companies.logoUrl,
      companyActive: companies.active,
      openJobs: sql<number>`(select count(*)::int from jobs j where j.company_id = ${companies.id} and j.status = 'open')`,
    })
    .from(fundingEvents)
    .leftJoin(companies, eq(companies.id, fundingEvents.companyId))
    .where(and(eq(fundingEvents.status, "accepted"), sql`${fundingEvents.announcedAt} > now() - make_interval(days => ${days})`))
    .orderBy(desc(fundingEvents.announcedAt))
    .limit(limit);
  return rows.map((r) => ({
    ...r,
    announcedAt: r.announcedAt ? new Date(String(r.announcedAt)) : null,
    openJobs: Number(r.openJobs ?? 0),
    /** First source link that is a real http(s) URL (news article). */
    source: r.sourceUrls.find((u) => /^https?:\/\//.test(u)) ?? null,
  }));
}
export type FundingNewsItem = Awaited<ReturnType<typeof fundingNews>>[number];
