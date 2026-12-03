/** Company + ATS upserts shared by seed / discover. */
import { detectAts, registrableDomain, slugify, type AtsConfig, type DetectInput, type VerifiedAts } from "@job95/core";
import type { NodeDb } from "@job95/db/node";
import { companies, companyAts, type Ats, type CompanyType } from "@job95/db/schema";
import { and, eq, sql } from "drizzle-orm";

export type CompanyInput = {
  name: string;
  domain?: string | null;
  careersUrl?: string | null;
  type?: CompanyType;
  typeConfidence?: number;
  typeEvidence?: string;
  hq?: string | null;
  isYc?: boolean;
  ycBatch?: string | null;
  teamSize?: number | null;
  source: string;
  hint?: { ats: Ats; slug: string; config?: AtsConfig } | null;
};

/** Unverified companies are re-checked at most once a week. */
export const RETRY_DAYS = 7;
export const dueForDetect = sql`(${companies.detectAttemptedAt} is null or ${companies.detectAttemptedAt} < now() - make_interval(days => ${RETRY_DAYS}))`;

/** Find a company by its website domain ("www.foo.com", "careers.foo.com" → "foo.com"). */
export async function companyByDomain(db: NodeDb, domain: string | null | undefined): Promise<{ id: number; slug: string; active: boolean; detectAttemptedAt: Date | null } | null> {
  if (!domain) return null;
  const d = registrableDomain(domain.replace(/^https?:\/\//, "").split("/")[0] ?? "");
  if (!d) return null;
  const [row] = await db
    .select({ id: companies.id, slug: companies.slug, active: companies.active, detectAttemptedAt: companies.detectAttemptedAt })
    .from(companies)
    .where(sql`${companies.domain} = ${d} or ${companies.domain} = ${"www." + d} or ${companies.domain} like ${"%." + d}`)
    .limit(1);
  return row ?? null;
}

export function logoFor(domain: string | null | undefined): string | null {
  if (!domain) return null;
  // Public favicon service; swapped for a self-hosted logo later if needed.
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`;
}

/** Insert or update a company by slug. Never downgrades known facts to null. */
export async function upsertCompany(db: NodeDb, c: CompanyInput): Promise<number> {
  const slug = slugify(c.name) || slugify(c.domain ?? "company");
  const values = {
    name: c.name,
    slug,
    domain: c.domain ?? null,
    careersUrl: c.careersUrl ?? null,
    logoUrl: logoFor(c.domain),
    hqCountry: c.hq ?? null,
    indiaPresence: c.hq === "IN",
    companyType: c.type ?? "unknown",
    companyTypeConfidence: c.typeConfidence ?? (c.type ? 0.6 : 0),
    companyTypeEvidence: c.typeEvidence ?? (c.type ? `${c.source} list` : null),
    isYc: c.isYc ?? false,
    ycBatch: c.ycBatch ?? null,
    teamSize: c.teamSize ?? null,
    source: c.source,
  };
  const [row] = await db
    .insert(companies)
    .values(values)
    .onConflictDoUpdate({
      target: companies.slug,
      set: {
        name: values.name,
        domain: sql`coalesce(${companies.domain}, excluded.domain)`,
        careersUrl: sql`coalesce(excluded.careers_url, ${companies.careersUrl})`,
        logoUrl: sql`coalesce(${companies.logoUrl}, excluded.logo_url)`,
        hqCountry: sql`coalesce(excluded.hq_country, ${companies.hqCountry})`,
        indiaPresence: sql`${companies.indiaPresence} or excluded.india_presence`,
        isYc: sql`${companies.isYc} or excluded.is_yc`,
        ycBatch: sql`coalesce(excluded.yc_batch, ${companies.ycBatch})`,
        teamSize: sql`coalesce(excluded.team_size, ${companies.teamSize})`,
        // Only replace the type when the new evidence is at least as confident.
        companyType: sql`case when excluded.company_type_confidence >= ${companies.companyTypeConfidence} then excluded.company_type else ${companies.companyType} end`,
        companyTypeConfidence: sql`greatest(excluded.company_type_confidence, ${companies.companyTypeConfidence})`,
        companyTypeEvidence: sql`case when excluded.company_type_confidence >= ${companies.companyTypeConfidence} then excluded.company_type_evidence else ${companies.companyTypeEvidence} end`,
      },
    })
    .returning({ id: companies.id });
  if (!row) throw new Error(`upsert failed for ${c.name}`);
  return row.id;
}

/** Store a verified ATS as the company's primary board. */
export async function saveVerifiedAts(db: NodeDb, companyId: number, v: VerifiedAts): Promise<void> {
  const now = new Date();
  // Another company may already own this board (e.g. duplicate seed); skip if so.
  const owner = await db
    .select({ companyId: companyAts.companyId })
    .from(companyAts)
    .where(and(eq(companyAts.ats, v.ats), eq(companyAts.atsSlug, v.slug)))
    .limit(1);
  if (owner[0] && owner[0].companyId !== companyId) return;

  await db.transaction(async (tx) => {
    await tx
      .update(companyAts)
      .set({ isPrimary: false })
      .where(and(eq(companyAts.companyId, companyId), sql`not (${companyAts.ats} = ${v.ats} and ${companyAts.atsSlug} = ${v.slug})`));
    await tx
      .insert(companyAts)
      .values({
        companyId,
        ats: v.ats,
        atsSlug: v.slug,
        config: { ...v.config, evidence: v.evidence },
        isPrimary: true,
        active: true,
        verifiedAt: now,
        lastJobCount: v.jobCount,
      })
      .onConflictDoUpdate({
        target: [companyAts.ats, companyAts.atsSlug],
        set: { isPrimary: true, active: true, verifiedAt: now, config: { ...v.config, evidence: v.evidence }, consecutiveFailures: 0, lastJobCount: v.jobCount },
      });
  });
  await db.update(companies).set({ active: true }).where(eq(companies.id, companyId));
}

export async function markUnverified(db: NodeDb, companyId: number): Promise<void> {
  // A previous slug *guess* that no longer passes the rules is dropped.
  await db
    .update(companyAts)
    .set({ isPrimary: false, active: false })
    .where(and(eq(companyAts.companyId, companyId), sql`${companyAts.config}->>'evidence' = 'guess'`));
  // Keep the company, but inactive until a later discovery run verifies it.
  const hasAts = await db
    .select({ id: companyAts.id })
    .from(companyAts)
    .where(and(eq(companyAts.companyId, companyId), eq(companyAts.isPrimary, true)))
    .limit(1);
  if (!hasAts.length) await db.update(companies).set({ active: false }).where(eq(companies.id, companyId));
}

export async function detectAndSave(
  db: NodeDb,
  companyId: number,
  input: DetectInput,
  opts: { requireIndia?: boolean } = {},
): Promise<{ verified: VerifiedAts | null; tried: string[]; rejected?: VerifiedAts | null }> {
  const res = await detectAts(input);
  // Boards that only list jobs outside India don't help us; keep those companies inactive (retried weekly).
  const ok = res.verified && (opts.requireIndia ? (res.verified.indiaJobCount ?? 1) > 0 : true);
  if (ok && res.verified) await saveVerifiedAts(db, companyId, res.verified);
  else await markUnverified(db, companyId);
  await db
    .update(companies)
    .set({ detectAttemptedAt: new Date(), detectAttempts: sql`${companies.detectAttempts} + 1` })
    .where(eq(companies.id, companyId));
  return ok ? res : { verified: null, tried: res.tried, rejected: res.verified ?? null };
}
