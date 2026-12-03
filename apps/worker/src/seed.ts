/**
 * Load data/seed-companies.json, upsert every company and verify its ATS live.
 * Unverified companies are stored with active=false and retried by `discover`.
 *
 *   pnpm --filter worker seed            # only companies not yet verified
 *   pnpm --filter worker seed -- --all   # re-verify everything
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { mapLimit, type AtsConfig } from "@job95/core";
import { createNodeDb } from "@job95/db/node";
import { companies, companyAts, type Ats, type CompanyType } from "@job95/db/schema";
import { and, eq, isNotNull } from "drizzle-orm";
import { detectAndSave, dueForDetect, upsertCompany } from "./lib/companies";
import { Run } from "./lib/runs";

type SeedCompany = {
  name: string;
  domain: string;
  type?: CompanyType;
  hq?: string;
  ats?: Ats;
  slug?: string;
  config?: AtsConfig;
  careers_url?: string;
  is_yc?: boolean;
};

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");

export function loadSeed(): SeedCompany[] {
  const raw = JSON.parse(readFileSync(resolve(root, "data/seed-companies.json"), "utf8")) as { companies: SeedCompany[] };
  return raw.companies;
}

export async function runSeed(opts: { all?: boolean; limit?: number } = {}) {
  const { db, close } = createNodeDb();
  const run = await Run.start(db, "discover");
  run.stats.phase = "seed";
  const unverified: string[] = [];
  try {
    let seed = loadSeed();
    if (opts.limit) seed = seed.slice(0, opts.limit);
    console.log(`Seeding ${seed.length} companies…`);

    await mapLimit(seed, 4, async (s) => {
      try {
        const companyId = await upsertCompany(db, {
          name: s.name,
          domain: s.domain,
          careersUrl: s.careers_url,
          type: s.type,
          hq: s.hq,
          isYc: s.is_yc,
          source: "seed",
        });
        run.inc("companies");

        if (!opts.all) {
          const existing = await db
            .select({ id: companyAts.id })
            .from(companyAts)
            .where(and(eq(companyAts.companyId, companyId), eq(companyAts.isPrimary, true), isNotNull(companyAts.verifiedAt)))
            .limit(1);
          if (existing.length) {
            run.inc("already_verified");
            return;
          }
          // Unverified: retry at most once a week instead of every discovery run.
          const [due] = await db.select({ id: companies.id }).from(companies).where(and(eq(companies.id, companyId), dueForDetect));
          if (!due) {
            run.inc("retry_later");
            return;
          }
        }

        const res = await detectAndSave(db, companyId, {
          name: s.name,
          domain: s.domain,
          careersUrl: s.careers_url,
          hq: s.hq,
          hint: s.ats && s.slug ? { ats: s.ats, slug: s.slug, config: s.config } : null,
        });
        if (res.verified) {
          run.inc("verified");
          run.inc(`verified_${res.verified.ats}`);
          const v = res.verified;
          const changed = s.ats && (s.ats !== v.ats || s.slug?.toLowerCase() !== v.slug.toLowerCase());
          console.log(`  ✅ ${s.name.padEnd(28)} ${v.ats}:${v.slug} (${v.jobCount} jobs, ${v.indiaJobCount ?? "?"} India, via ${v.evidence})${changed ? "  [hint was wrong]" : ""}`);
        } else {
          run.inc("unverified");
          unverified.push(s.name);
          console.log(`  ❌ ${s.name.padEnd(28)} no ATS found (${res.tried.length} tries)`);
        }
      } catch (err) {
        run.error(`seed:${s.name}`, err);
        console.error(`  ⚠️  ${s.name}: ${(err as Error).message}`);
      }
    });
  } finally {
    await run.finish();
    console.log("\nSeed stats:", run.stats);
    if (unverified.length) console.log(`Unverified (kept inactive, retried by discover): ${unverified.join(", ")}`);
    await close();
  }
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const limitArg = process.argv.find((a) => a.startsWith("--limit="));
  await runSeed({ all: process.argv.includes("--all"), limit: limitArg ? Number(limitArg.split("=")[1]) : undefined });
}
