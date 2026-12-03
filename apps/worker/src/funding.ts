/**
 * Funding pipeline (runs inside `discover`, twice a day). Fully automatic:
 *  1. Read funding news (Google News searches, Inc42, YourStory RSS).
 *  2. Extract company / amount / round / investors from each headline (rules).
 *  3. Merge duplicates: same company within ±10 days → one event, more sources.
 *  4. Auto-accept: ≥2 independent sources, or 1 source with a confident extraction.
 *  5. Match to a tracked company (or add it and try to find its job board), mark is_hot,
 *     set last_funding_*. "Hot" expires after 90 days.
 */
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { decodeEntities, isIndiaFunding, normalizeCompanyName, parseFundingHeadline, politeFetch, slugify } from "@job95/core";
import { createNodeDb, type NodeDb } from "@job95/db/node";
import { companies, companyAts, fundingEvents } from "@job95/db/schema";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { detectAndSave, upsertCompany } from "./lib/companies";
import { Run } from "./lib/runs";

const GN = (q: string) => `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-IN&gl=IN&ceid=IN:en`;
const FEEDS = [
  GN("startup raises funding India when:2d"),
  GN('"Series A" OR "Series B" OR "Series C" India startup when:2d'),
  GN('"seed round" OR "pre-seed" India startup when:2d'),
  "https://inc42.com/buzz/feed/",
  "https://yourstory.com/feed",
];
const ACCEPT_CONFIDENCE = 0.75;
const HOT_DAYS = 90;
const MAX_NEW_COMPANY_LOOKUPS = 12;

type Item = { title: string; link: string; date: Date; source: string };

function parseRss(xml: string): Item[] {
  const out: Item[] = [];
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const block = m[1] ?? "";
    const tag = (t: string) => decodeEntities((block.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`))?.[1] ?? "").replace(/<!\[CDATA\[|\]\]>/g, "").trim());
    const title = tag("title");
    const link = tag("link");
    const date = new Date(tag("pubDate"));
    const source = tag("source") || (() => {
      try {
        return new URL(link).hostname.replace(/^www\./, "");
      } catch {
        return "unknown";
      }
    })();
    if (title && link && !Number.isNaN(date.getTime())) out.push({ title, link, date, source: source.toLowerCase() });
  }
  return out;
}

async function fetchFeeds(run: Run): Promise<Item[]> {
  const all: Item[] = [];
  for (const url of FEEDS) {
    try {
      const res = await politeFetch(url, { timeoutMs: 20_000, retries: 2, headers: { Accept: "application/rss+xml, application/xml, text/xml" } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      all.push(...parseRss(await res.text()));
    } catch (err) {
      run.error(`feed:${new URL(url).hostname}`, err);
    }
  }
  return all;
}

async function upsertEvent(db: NodeDb, it: Item, run: Run) {
  const p = parseFundingHeadline(it.title);
  if (!p) return;
  run.inc("headlines_parsed");
  const key = normalizeCompanyName(p.company);
  if (key.length < 2) return;

  const lo = new Date(it.date.getTime() - 10 * 86_400_000);
  const hi = new Date(it.date.getTime() + 10 * 86_400_000);
  // Same company within ±10 days. Names that are prefixes of each other ("Anubal" / "Anubal Fusion")
  // count as the same company when the shorter one is at least 4 letters.
  const [existing] = await db
    .select()
    .from(fundingEvents)
    .where(
      and(
        sql`(${fundingEvents.dedupeKey} = ${key} or (length(${fundingEvents.dedupeKey}) >= 4 and ${key} like ${fundingEvents.dedupeKey} || '%') or (length(${key}) >= 4 and ${fundingEvents.dedupeKey} like ${key + "%"}))`,
        gt(fundingEvents.announcedAt, lo),
        lt(fundingEvents.announcedAt, hi),
      ),
    )
    .limit(1);

  if (existing) {
    if (existing.sourceUrls.includes(it.link)) return;
    // Amounts must roughly agree (±10%) for this to count as the same round from another source.
    const agree = !existing.amountUsd || !p.amountUsd || Math.abs(existing.amountUsd - p.amountUsd) / existing.amountUsd <= 0.1;
    if (!agree) return;
    const sources = [...existing.sourceUrls, it.link].slice(0, 10);
    const count = existing.sourceCount + 1;
    await db
      .update(fundingEvents)
      .set({
        sourceUrls: sources,
        sourceCount: count,
        amountUsd: existing.amountUsd ?? p.amountUsd,
        amountText: existing.amountText ?? p.amountText,
        round: existing.round ?? p.round,
        investors: existing.investors.length ? existing.investors : p.investors,
        confidence: Math.max(existing.confidence, p.confidence),
        status: count >= 2 || Math.max(existing.confidence, p.confidence) >= ACCEPT_CONFIDENCE ? "accepted" : existing.status,
      })
      .where(eq(fundingEvents.id, existing.id));
    run.inc("events_merged");
    return;
  }

  await db.insert(fundingEvents).values({
    companyNameRaw: p.company,
    round: p.round,
    amountUsd: p.amountUsd,
    amountText: p.amountText,
    investors: p.investors,
    announcedAt: it.date,
    sourceUrls: [it.link],
    sourceCount: 1,
    confidence: p.confidence,
    status: p.confidence >= ACCEPT_CONFIDENCE ? "accepted" : "pending",
    dedupeKey: key,
  });
  run.inc("events_new");
}

/** Link accepted events to companies; add unknown companies and look for their job boards. */
async function matchCompanies(db: NodeDb, run: Run) {
  const events = await db
    .select()
    .from(fundingEvents)
    .where(and(eq(fundingEvents.status, "accepted"), sql`${fundingEvents.companyId} is null`, gt(fundingEvents.announcedAt, new Date(Date.now() - HOT_DAYS * 86_400_000))));
  if (!events.length) return;

  const all = await db.select({ id: companies.id, name: companies.name, slug: companies.slug }).from(companies);
  const byKey = new Map(all.map((c) => [normalizeCompanyName(c.name), c]));
  let lookups = 0;

  for (const e of events) {
    let company = byKey.get(e.dedupeKey);
    if (!company && lookups < MAX_NEW_COMPANY_LOOKUPS) {
      // New company from the news: add it (inactive until a job board is verified) and try to detect one.
      lookups++;
      const id = await upsertCompany(db, { name: e.companyNameRaw, source: "funding", type: "startup", typeConfidence: 0.7, typeEvidence: "recent funding round", hq: "IN" });
      const res = await detectAndSave(db, id, { name: e.companyNameRaw, hq: "IN" }).catch(() => ({ verified: null }));
      run.inc(res.verified ? "new_companies_with_board" : "new_companies_no_board");
      company = { id, name: e.companyNameRaw, slug: slugify(e.companyNameRaw) };
      byKey.set(e.dedupeKey, company);
    }
    if (!company) continue;
    await db.update(fundingEvents).set({ companyId: company.id }).where(eq(fundingEvents.id, e.id));
    await db
      .update(companies)
      .set({
        isHot: true,
        lastFundingAt: e.announcedAt,
        lastFundingRound: e.round,
        lastFundingAmountUsd: e.amountUsd,
      })
      .where(
        and(
          eq(companies.id, company.id),
          sql`(${companies.lastFundingAt} is null or ${companies.lastFundingAt} <= ${(e.announcedAt ?? new Date()).toISOString()}::timestamptz)`,
        ),
      );
    run.inc("companies_marked_hot");
  }
}

export async function runFunding() {
  const { db, close } = createNodeDb();
  const run = await Run.start(db, "discover");
  run.stats.phase = "funding";
  try {
    const items = await fetchFeeds(run);
    run.stats.headlines = items.length;
    const fresh = items.filter((i) => Date.now() - i.date.getTime() < 14 * 86_400_000 && isIndiaFunding(i.title, i.source));
    run.stats.india_headlines = fresh.length;
    for (const it of fresh) {
      try {
        await upsertEvent(db, it, run);
      } catch (err) {
        run.error("event", err);
      }
    }
    await matchCompanies(db, run);
    // Funding "heat" fades after 90 days.
    const cooled = await db
      .update(companies)
      .set({ isHot: false })
      .where(and(eq(companies.isHot, true), lt(companies.lastFundingAt, new Date(Date.now() - HOT_DAYS * 86_400_000))))
      .returning({ id: companies.id });
    run.stats.cooled = cooled.length;
    const [{ hot } = { hot: 0 }] = await db.select({ hot: sql<number>`count(*)::int` }).from(companies).where(eq(companies.isHot, true));
    const [{ boards } = { boards: 0 }] = await db
      .select({ boards: sql<number>`count(*)::int` })
      .from(companies)
      .innerJoin(companyAts, eq(companyAts.companyId, companies.id))
      .where(and(eq(companies.isHot, true), eq(companyAts.isPrimary, true)));
    run.stats.hot_companies = Number(hot);
    run.stats.hot_with_job_board = Number(boards);
  } finally {
    await run.finish();
    console.log("Funding stats:", run.stats, run.errors.length ? run.errors.slice(0, 5) : "");
    await close();
  }
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) await runFunding();
