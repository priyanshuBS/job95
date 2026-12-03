/**
 * Jobs crawl: fetch every active company's ATS feed, upsert jobs, close missing ones.
 *
 * Rules:
 *  - first_seen_at is set on insert and NEVER updated.
 *  - A job missing from 2 consecutive SUCCESSFUL fetches → status=closed. Failed fetches never close anything.
 *  - Per-company failures tracked on company_ats; deactivated after 10 in a row, retried weekly.
 *
 *   pnpm --filter worker crawl [-- --company=<slug>] [--limit=N]
 */
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { enrichJob, getAdapter, jitter, mapLimit, sleep, type EnrichedJob } from "@job95/core";
import { createNodeDb, type NodeDb } from "@job95/db/node";
import { companies, companyAts, jobs, type Ats, type AtsConfig, type CompanyType } from "@job95/db/schema";
import { and, eq, inArray, sql } from "drizzle-orm";
import { cleanup } from "./lib/cleanup";
import { Run } from "./lib/runs";

const CONCURRENCY = Number(process.env.CRAWL_CONCURRENCY) || 5;
const MAX_FAILURES = 10;
const MISSES_TO_CLOSE = 2;
const NEAR_DUP_DAYS = 7;

type Target = {
  atsId: number;
  ats: Ats;
  slug: string;
  config: AtsConfig;
  consecutiveFailures: number;
  companyId: number;
  companyName: string;
  companySlug: string;
  domain: string | null;
  companyType: CompanyType;
  indiaPresence: boolean;
  isHot: boolean;
};

export type CompanyCrawlStats = {
  fetched: number;
  inScope: number;
  inserted: number;
  updated: number;
  unchanged: number;
  missed: number;
  closed: number;
  reopened: number;
  rejected: number;
  duplicates: number;
};

type CrawlOpts = { company?: string; limit?: number; ats?: Ats; refreshDetails?: boolean };

async function loadTargets(db: NodeDb, opts: CrawlOpts): Promise<Target[]> {
  const rows = await db
    .select({
      atsId: companyAts.id,
      ats: companyAts.ats,
      slug: companyAts.atsSlug,
      config: companyAts.config,
      consecutiveFailures: companyAts.consecutiveFailures,
      companyId: companies.id,
      companyName: companies.name,
      companySlug: companies.slug,
      domain: companies.domain,
      companyType: companies.companyType,
      indiaPresence: companies.indiaPresence,
      isHot: companies.isHot,
    })
    .from(companyAts)
    .innerJoin(companies, eq(companies.id, companyAts.companyId))
    .where(
      and(
        eq(companyAts.isPrimary, true),
        eq(companies.active, true),
        opts.company ? eq(companies.slug, opts.company) : undefined,
        opts.ats ? eq(companyAts.ats, opts.ats) : undefined,
        // inactive boards get a weekly retry
        sql`(${companyAts.active} or ${companyAts.lastAttemptAt} is null or ${companyAts.lastAttemptAt} < now() - interval '7 days')`,
      ),
    )
    .orderBy(sql`${companies.isHot} desc`, companies.id);
  const supported = rows.filter((r) => getAdapter(r.ats));
  return opts.limit ? supported.slice(0, opts.limit) : supported;
}

function chunk<T>(arr: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
}

/** Keys used for near-duplicate detection: same normalized title + same city (or "remote"). */
function dupKeys(j: { titleNormalized: string; cityNormalized: string[]; isRemote: boolean }): string[] {
  const places = j.cityNormalized.length ? j.cityNormalized : [j.isRemote ? "remote" : "india"];
  return places.map((p) => `${j.titleNormalized}|${p}`);
}

function rowValues(e: EnrichedJob) {
  return {
    title: e.title,
    titleNormalized: e.titleNormalized,
    descriptionText: e.descriptionText,
    applyUrl: e.applyUrl,
    locations: e.locations,
    cityNormalized: e.cityNormalized,
    country: e.country,
    isRemote: e.isRemote,
    workplaceType: e.workplaceType,
    employmentType: e.employmentType,
    department: e.department,
    experienceMin: e.experienceMin,
    experienceMax: e.experienceMax,
    experienceBand: e.experienceBand,
    isFresherFriendly: e.isFresherFriendly,
    roleCategory: e.roleCategory,
    roleFamily: e.roleFamily,
    skills: e.skills,
    salaryMinInr: e.salaryMinInr,
    salaryMaxInr: e.salaryMaxInr,
    salaryText: e.salaryText,
    postedAt: e.postedAt,
    contentHash: e.contentHash,
  };
}

export async function crawlCompany(db: NodeDb, t: Target, opts: { refreshDetails?: boolean } = {}): Promise<CompanyCrawlStats> {
  const adapter = getAdapter(t.ats);
  if (!adapter) throw new Error(`no adapter for ${t.ats}`);

  const existing = await db
    .select({
      id: jobs.id,
      externalId: jobs.externalId,
      contentHash: jobs.contentHash,
      status: jobs.status,
      rejectReason: jobs.rejectReason,
      titleNormalized: jobs.titleNormalized,
      cityNormalized: jobs.cityNormalized,
      isRemote: jobs.isRemote,
      firstSeenAt: jobs.firstSeenAt,
    })
    .from(jobs)
    .where(and(eq(jobs.companyId, t.companyId), eq(jobs.ats, t.ats)));
  const byExt = new Map(existing.map((r) => [r.externalId, r]));

  const raw = await adapter.fetchJobs({ ats: t.ats, slug: t.slug, config: t.config }, { knownIds: opts.refreshDetails ? new Set<string>() : new Set(byExt.keys()) });
  const partial = new Set(raw.filter((r) => r.partial).map((r) => r.externalId));

  const s: CompanyCrawlStats = { fetched: raw.length, inScope: 0, inserted: 0, updated: 0, unchanged: 0, missed: 0, closed: 0, reopened: 0, rejected: 0, duplicates: 0 };
  const ctx = { id: t.companyId, name: t.companyName, slug: t.companySlug, domain: t.domain, companyType: t.companyType, indiaPresence: t.indiaPresence };

  // Enrich, keep India / remote-open, dedupe by external id within the feed.
  const feed = new Map<string, EnrichedJob>();
  for (const r of raw) {
    if (!r.externalId || feed.has(r.externalId)) continue;
    const e = enrichJob(r, t.ats, ctx);
    if (e.inScope) feed.set(e.externalId, e);
  }
  s.inScope = feed.size;

  const now = new Date();

  // Near-dup index: open jobs from the last 7 days.
  const dupIndex = new Map<string, number>();
  const recentCutoff = now.getTime() - NEAR_DUP_DAYS * 86_400_000;
  for (const r of existing) {
    if (r.status !== "open" || r.firstSeenAt.getTime() < recentCutoff || !feed.has(r.externalId)) continue;
    for (const k of dupKeys(r)) if (!dupIndex.has(k)) dupIndex.set(k, r.id);
  }

  const toInsert: EnrichedJob[] = [];
  const changed: Array<{ id: number; e: EnrichedJob; wasClosed: boolean; keepRejected: boolean }> = [];
  const unchangedIds: number[] = [];
  for (const e of feed.values()) {
    const ex = byExt.get(e.externalId);
    if (!ex) toInsert.push(e);
    // List-only data (no description) never overwrites stored content.
    else if (ex.contentHash !== e.contentHash && !partial.has(e.externalId))
      changed.push({ id: ex.id, e, wasClosed: ex.status === "closed", keepRejected: ex.rejectReason === "duplicate" });
    else unchangedIds.push(ex.id);
  }

  // ---- inserts: primaries first (to get ids), then near-duplicates pointing at them
  const primaries: EnrichedJob[] = [];
  const dups: Array<{ e: EnrichedJob; key: string }> = [];
  const batchKeys = new Map<string, EnrichedJob>();
  for (const e of toInsert) {
    const keys = dupKeys(e);
    const hit = keys.find((k) => dupIndex.has(k) || batchKeys.has(k));
    if (hit && !e.rejectReason) dups.push({ e, key: hit });
    else {
      primaries.push(e);
      if (!e.rejectReason) keys.forEach((k) => batchKeys.has(k) || batchKeys.set(k, e));
    }
  }

  const insertRows = async (list: Array<{ e: EnrichedJob; dupOf?: number | null }>) => {
    const idsByExt = new Map<string, number>();
    for (const part of chunk(list, 100)) {
      if (!part.length) continue;
      const ret = await db
        .insert(jobs)
        .values(
          part.map(({ e, dupOf }) => ({
            ...rowValues(e),
            companyId: t.companyId,
            ats: t.ats,
            externalId: e.externalId,
            slug: e.slug,
            status: e.rejectReason || dupOf ? ("rejected" as const) : ("open" as const),
            rejectReason: e.rejectReason ?? (dupOf ? "duplicate" : null),
            duplicateOfId: dupOf ?? null,
            firstSeenAt: now,
            lastSeenAt: now,
          })),
        )
        .onConflictDoNothing()
        .returning({ id: jobs.id, externalId: jobs.externalId });
      ret.forEach((r) => idsByExt.set(r.externalId, r.id));
    }
    return idsByExt;
  };

  const primaryIds = await insertRows(primaries.map((e) => ({ e })));
  s.inserted += primaryIds.size;
  s.rejected += primaries.filter((e) => e.rejectReason).length;
  for (const [k, e] of batchKeys) {
    const id = primaryIds.get(e.externalId);
    if (id && !dupIndex.has(k)) dupIndex.set(k, id);
  }
  const dupIds = await insertRows(dups.map(({ e, key }) => ({ e, dupOf: dupIndex.get(key) ?? null })));
  s.inserted += dupIds.size;
  s.duplicates += dupIds.size;

  // ---- changed content: update fields, never first_seen_at / slug
  for (const c of changed) {
    await db
      .update(jobs)
      .set({
        ...rowValues(c.e),
        lastSeenAt: now,
        missCount: 0,
        ...(c.e.rejectReason
          ? { status: "rejected" as const, rejectReason: c.e.rejectReason }
          : c.keepRejected
            ? {}
            : { status: "open" as const, rejectReason: null, closedAt: null }),
      })
      .where(eq(jobs.id, c.id));
    s.updated++;
    if (c.wasClosed && !c.e.rejectReason) s.reopened++;
  }

  // ---- unchanged: touch last_seen, reset misses, reopen if it had been closed
  for (const part of chunk(unchangedIds, 500)) {
    await db.update(jobs).set({ lastSeenAt: now, missCount: 0 }).where(inArray(jobs.id, part));
    const re = await db
      .update(jobs)
      .set({ status: "open", closedAt: null })
      .where(and(inArray(jobs.id, part), eq(jobs.status, "closed")))
      .returning({ id: jobs.id });
    s.reopened += re.length;
  }
  s.unchanged = unchangedIds.length;

  // ---- missing from this (successful) fetch → miss_count++, close after 2
  const missingIds = existing.filter((r) => !feed.has(r.externalId) && r.status !== "closed").map((r) => r.id);
  const closedIds: number[] = [];
  for (const part of chunk(missingIds, 500)) {
    const ret = await db
      .update(jobs)
      .set({
        missCount: sql`${jobs.missCount} + 1`,
        status: sql`case when ${jobs.missCount} + 1 >= ${MISSES_TO_CLOSE} then 'closed'::job_status else ${jobs.status} end`,
        closedAt: sql`case when ${jobs.missCount} + 1 >= ${MISSES_TO_CLOSE} then coalesce(${jobs.closedAt}, now()) else ${jobs.closedAt} end`,
      })
      .where(inArray(jobs.id, part))
      .returning({ id: jobs.id, status: jobs.status });
    s.missed += ret.length;
    ret.filter((r) => r.status === "closed").forEach((r) => closedIds.push(r.id));
  }
  s.closed = closedIds.length;

  // A closed primary hands over to one of its still-open duplicates.
  if (closedIds.length) {
    await db.execute(sql`
      update jobs set status = 'open', reject_reason = null, duplicate_of_id = null
      where id in (
        select distinct on (duplicate_of_id) id from jobs
        where duplicate_of_id in (${sql.join(closedIds.map((id) => sql`${id}`), sql`, `)})
          and status = 'rejected' and reject_reason = 'duplicate'
        order by duplicate_of_id, first_seen_at
      )`);
  }

  if (!t.indiaPresence && [...feed.values()].some((e) => e.country === "IN")) {
    await db.update(companies).set({ indiaPresence: true }).where(eq(companies.id, t.companyId));
  }

  await db
    .update(companyAts)
    .set({ lastAttemptAt: now, lastSuccessAt: now, consecutiveFailures: 0, active: true, lastError: null, lastJobCount: raw.length })
    .where(eq(companyAts.id, t.atsId));

  return s;
}

async function recordFailure(db: NodeDb, t: Target, err: unknown) {
  const failures = t.consecutiveFailures + 1;
  await db
    .update(companyAts)
    .set({
      lastAttemptAt: new Date(),
      consecutiveFailures: failures,
      lastError: (err instanceof Error ? err.message : String(err)).slice(0, 500),
      active: failures < MAX_FAILURES,
    })
    .where(eq(companyAts.id, t.atsId));
}

export async function runCrawl(opts: CrawlOpts = {}) {
  const { db, close } = createNodeDb();
  const run = await Run.start(db, "jobs");
  const started = Date.now();
  try {
    const targets = await loadTargets(db, opts);
    console.log(`Crawling ${targets.length} companies (concurrency ${CONCURRENCY})…`);
    run.stats.companies_total = targets.length;

    await mapLimit(targets, CONCURRENCY, async (t) => {
      await sleep(jitter(300, 1500));
      try {
        const s = await crawlCompany(db, t, { refreshDetails: opts.refreshDetails });
        run.inc("companies_checked");
        if (s.inScope > 0) run.inc("companies_with_jobs");
        run.inc("fetched", s.fetched);
        run.inc("in_scope", s.inScope);
        run.inc("new_jobs", s.inserted);
        run.inc("updated", s.updated);
        run.inc("closed", s.closed);
        run.inc("reopened", s.reopened);
        run.inc("rejected", s.rejected);
        run.inc("duplicates", s.duplicates);
        console.log(
          `  ✅ ${t.companyName.padEnd(28)} ${String(s.fetched).padStart(4)} fetched · ${String(s.inScope).padStart(3)} india · +${s.inserted} new · ${s.updated} upd · ${s.closed} closed`,
        );
      } catch (err) {
        run.inc("companies_failed");
        run.error(`${t.ats}:${t.slug}`, err);
        await recordFailure(db, t, err).catch(() => {});
        console.error(`  ❌ ${t.companyName.padEnd(28)} ${(err as Error).message}`);
      }
    });
    try {
      Object.assign(run.stats, await cleanup(db));
    } catch (err) {
      run.error("cleanup", err);
    }
  } catch (err) {
    run.error("crawl", err);
    throw err;
  } finally {
    run.stats.duration_s = Math.round((Date.now() - started) / 1000);
    await run.finish();
    console.log("\nCrawl stats:", run.stats);
    await close();
  }
  return run;
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const arg = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];
  const limit = arg("limit");
  // --refresh-details: re-fetch detail pages for already-known jobs (SmartRecruiters), e.g. after a parser fix.
  const run = await runCrawl({
    company: arg("company"),
    limit: limit ? Number(limit) : undefined,
    ats: arg("ats") as Ats | undefined,
    refreshDetails: process.argv.includes("--refresh-details"),
  });
  // Exit non-zero only if *everything* failed (a few broken boards are normal).
  if (Number(run.stats.companies_checked ?? 0) === 0 && Number(run.stats.companies_total ?? 0) > 0) process.exit(1);
}
