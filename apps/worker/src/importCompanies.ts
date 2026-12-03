/**
 * Grow the company list from public company lists, then find each company's OWN job feed.
 *
 * Sources (see data/sources.json for terms and notes):
 *  - yc      YC companies (yc-oss dataset): active companies in India, plus hiring remote-friendly ones
 *  - mtf     moreThanFAANGM list of product companies (MIT licence): name + careers page
 *  - gcc     data/gcc-companies.json: global companies with India tech centres
 *  - funded  companies from our funding feed that don't have a job feed yet
 *
 * A company only becomes active when its own hiring system is found AND it lists jobs in India (or remote
 * roles open to India). Everything else is stored inactive and retried at most once a week. Lists are used
 * only for company names and websites; no job data comes from them.
 *
 *   pnpm --filter worker import-companies                 # all sources, up to 120 detections
 *   pnpm --filter worker import-companies -- --source=gcc --max=50
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { isAtsHost, mapLimit, registrableDomain, userAgent, type Ats, type AtsConfig, type CompanyType } from "@job95/core";
import { createNodeDb, type NodeDb } from "@job95/db/node";
import { companies, companyAts, fundingEvents } from "@job95/db/schema";
import { and, eq, sql } from "drizzle-orm";
import { companyByDomain, detectAndSave, dueForDetect, upsertCompany } from "./lib/companies";
import { Run } from "./lib/runs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");

export type Candidate = {
  name: string;
  domain: string | null;
  careersUrl?: string | null;
  type?: CompanyType;
  hq?: string | null;
  isYc?: boolean;
  ycBatch?: string | null;
  teamSize?: number | null;
  source: "yc" | "mtf" | "gcc" | "funded";
  /** Existing company (funded source). */
  companyId?: number;
  /** Known hiring system (still verified live before use). */
  hint?: { ats: Ats; slug: string; config?: AtsConfig } | null;
};

/** Job boards we never use, not even as a careers link. */
const BANNED_HOSTS = /(^|\.)(naukri|linkedin|indeed|glassdoor|foundit|monsterindia|instahyre|cutshort|wellfound|angel|internshala|unstop|letsintern|iimjobs|hirist|shine|timesjobs)\.(com|co|in|io)$/i;

export function hostOf(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url.startsWith("http") ? url : `https://${url}`).hostname.toLowerCase();
  } catch {
    return null;
  }
}

/** Website → bare domain; null for job boards and hiring-system hosts (those aren't the company's site). */
export function companyDomain(url: string | null | undefined): string | null {
  const h = hostOf(url);
  if (!h || BANNED_HOSTS.test(h) || isAtsHost(h)) return null;
  return registrableDomain(h);
}

/* ---------------------------------------------------------------- sources */

type YcCompany = {
  name: string;
  website?: string | null;
  regions?: string[] | null;
  all_locations?: string | null;
  isHiring?: boolean | null;
  status?: string | null;
  batch?: string | null;
  team_size?: number | null;
};

export function pickYc(list: YcCompany[]): Candidate[] {
  return list
    .filter((c) => c.status === "Active" && c.website)
    .filter((c) => {
      const india = (c.regions ?? []).some((r) => /india/i.test(r)) || /india/i.test(c.all_locations ?? "");
      const remoteHiring = Boolean(c.isHiring) && (c.regions ?? []).some((r) => /remote/i.test(r)) && (c.team_size ?? 0) >= 10;
      return india || remoteHiring;
    })
    .map((c) => {
      const india = (c.regions ?? []).some((r) => /india/i.test(r)) || /india/i.test(c.all_locations ?? "");
      return {
        name: c.name.trim(),
        domain: companyDomain(c.website),
        type: "startup" as const,
        hq: india ? "IN" : null,
        isYc: true,
        ycBatch: c.batch ?? null,
        teamSize: c.team_size ?? null,
        source: "yc" as const,
      };
    })
    .filter((c) => c.domain);
}

/** moreThanFAANGM README: `<a href="https://careers.foo.com">Foo</a>` table cells. */
export function parseMtf(readme: string): Candidate[] {
  const out = new Map<string, Candidate>();
  for (const m of readme.matchAll(/<a href="(https?:\/\/[^"]+)"[^>]*>([^<]{2,60})<\/a>/g)) {
    const url = m[1]!;
    const name = m[2]!.trim();
    const host = hostOf(url);
    if (!host || /github\.com|shields\.io|twitter\.com|laobi\.icu|kaustubh/i.test(host)) continue;
    if (BANNED_HOSTS.test(host)) {
      // Careers link points at a job board: keep the company, but never use that link.
      out.set(name.toLowerCase(), { name, domain: null, source: "mtf", type: "product" });
      continue;
    }
    out.set(name.toLowerCase(), {
      name,
      domain: companyDomain(url),
      careersUrl: url,
      type: "product",
      source: "mtf",
    });
  }
  // Without a website or careers page there is nothing to verify.
  return [...out.values()].filter((c) => c.domain || c.careersUrl);
}

async function fetchJsonOrText(url: string, as: "json" | "text"): Promise<unknown> {
  const res = await fetch(url, { headers: { "User-Agent": userAgent() }, signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return as === "json" ? res.json() : res.text();
}

async function loadSource(db: NodeDb, source: Candidate["source"]): Promise<Candidate[]> {
  switch (source) {
    case "yc":
      return pickYc((await fetchJsonOrText("https://yc-oss.github.io/api/companies/all.json", "json")) as YcCompany[]);
    case "mtf":
      return parseMtf((await fetchJsonOrText("https://raw.githubusercontent.com/Kaustubh-Natuskar/moreThanFAANGM/master/README.md", "text")) as string);
    case "gcc": {
      const raw = JSON.parse(readFileSync(resolve(root, "data/gcc-companies.json"), "utf8")) as {
        companies: Array<{ name: string; domain: string; type?: CompanyType; hq?: string; careers_url?: string; ats?: Ats; slug?: string; config?: AtsConfig }>;
      };
      return raw.companies.map((c) => ({
        name: c.name,
        domain: c.domain,
        careersUrl: c.careers_url ?? null,
        type: c.type ?? "mnc",
        hq: c.hq ?? null,
        source: "gcc",
        hint: c.ats ? { ats: c.ats, slug: c.slug ?? "", config: c.config } : null,
      }));
    }
    case "funded": {
      // Funded companies with no verified job feed ("Jobs coming soon" on the site).
      const rows = await db
        .selectDistinct({ id: companies.id, name: companies.name, domain: companies.domain, careersUrl: companies.careersUrl, hq: companies.hqCountry })
        .from(fundingEvents)
        .innerJoin(companies, eq(companies.id, fundingEvents.companyId))
        .where(sql`not exists (select 1 from ${companyAts} a where a.company_id = ${companies.id} and a.is_primary and a.active)`);
      return rows.map((r) => ({ name: r.name, domain: r.domain, careersUrl: r.careersUrl, hq: r.hq, source: "funded", companyId: r.id }));
    }
  }
}

/* -------------------------------------------------------------------- run */

export async function runImport(opts: { sources?: Array<Candidate["source"]>; max?: number } = {}) {
  const sources = opts.sources ?? ["funded", "gcc", "yc", "mtf"];
  const max = opts.max ?? 120;
  const { db, close } = createNodeDb();
  const run = await Run.start(db, "discover");
  run.stats.phase = "import";
  try {
    // 1. Collect candidates (funded first: those companies are hiring now).
    const all: Candidate[] = [];
    for (const s of sources) {
      try {
        const list = await loadSource(db, s);
        run.stats[`listed_${s}`] = list.length;
        all.push(...list);
      } catch (err) {
        run.error(`source:${s}`, err);
      }
    }

    // 2. Skip companies that are already live, or were checked in the last week.
    const todo: Array<Candidate & { existingId?: number }> = [];
    const seen = new Set<string>();
    for (const c of all) {
      const key = c.domain ?? c.name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const existing = c.companyId ? { id: c.companyId } : await companyByDomain(db, c.domain);
      if (existing) {
        const [row] = await db
          .select({ id: companies.id })
          .from(companies)
          .where(
            and(
              eq(companies.id, existing.id),
              dueForDetect,
              sql`not exists (select 1 from ${companyAts} a where a.company_id = ${companies.id} and a.is_primary and a.active and a.verified_at is not null)`,
            ),
          );
        if (!row) {
          run.inc("skipped_known");
          continue;
        }
        todo.push({ ...c, existingId: existing.id });
      } else todo.push(c);
      if (todo.length >= max) break;
    }
    console.log(`Import: ${all.length} listed → ${todo.length} to check (max ${max})`);

    // 3. Detect + verify (slow and polite: 3 companies at a time).
    await mapLimit(todo, 3, async (c) => {
      try {
        const companyId =
          c.existingId ??
          (await upsertCompany(db, {
            name: c.name,
            domain: c.domain,
            careersUrl: c.careersUrl,
            type: c.type,
            typeConfidence: c.source === "gcc" ? 0.8 : c.source === "yc" ? 0.9 : 0.6,
            hq: c.hq,
            isYc: c.isYc,
            ycBatch: c.ycBatch,
            teamSize: c.teamSize,
            source: c.source,
          }));
        const res = await detectAndSave(db, companyId, { name: c.name, domain: c.domain, careersUrl: c.careersUrl, hq: c.hq, hint: c.hint, tryWorkday: c.type === "mnc" || (c.teamSize ?? 0) >= 1000 }, { requireIndia: true });
        run.inc("checked");
        if (res.verified) {
          run.inc("verified");
          run.inc(`verified_${c.source}`);
          run.inc(`verified_${res.verified.ats}`);
          console.log(`  ✅ [${c.source}] ${c.name.padEnd(28)} ${res.verified.ats}:${res.verified.slug} (${res.verified.indiaJobCount ?? "?"} India of ${res.verified.jobCount})`);
        } else {
          run.inc("unverified");
          const why = res.rejected ? `board found, no India jobs (${res.rejected.ats})` : `no feed (${res.tried.length} tries)`;
          console.log(`  ·  [${c.source}] ${c.name.padEnd(28)} ${why}`);
        }
      } catch (err) {
        run.error(`import:${c.name}`, err);
      }
    });
  } finally {
    await run.finish();
    console.log("\nImport stats:", run.stats);
    await close();
  }
  return run;
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const arg = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];
  const src = arg("source");
  await runImport({
    sources: src ? (src.split(",") as Array<Candidate["source"]>) : undefined,
    max: arg("max") ? Number(arg("max")) : undefined,
  });
}
