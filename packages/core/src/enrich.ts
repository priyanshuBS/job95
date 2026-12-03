/**
 * Turn a RawJob from an adapter into the fully tagged row we store.
 * Pure function — no I/O — so it is cheap to unit test.
 */
import { parseExperience } from "./experience";
import { classifyLocation } from "./location";
import { classifyRole } from "./role";
import { parseSalary } from "./salary";
import { scamCheck } from "./scam";
import { extractSkills } from "./skills";
import { htmlToText, normalizeTitle, sha256, shortHash, slugify } from "./text";
import type { Ats, CompanyContext, ExperienceBand, RawJob, RoleCategory, WorkplaceType } from "./types";

/** Bump when tagging rules change (role / experience / salary / skills) to re-process stored jobs. */
export const ENRICH_VERSION = 3;

export type EnrichedJob = {
  ats: Ats;
  externalId: string;
  slug: string;
  title: string;
  titleNormalized: string;
  descriptionText: string;
  applyUrl: string;
  locations: string[];
  cityNormalized: string[];
  country: string | null;
  isRemote: boolean;
  workplaceType: WorkplaceType | null;
  employmentType: string | null;
  department: string | null;
  experienceMin: number | null;
  experienceMax: number | null;
  experienceBand: ExperienceBand;
  isFresherFriendly: boolean;
  roleCategory: RoleCategory;
  roleFamily: string;
  skills: string[];
  salaryMinInr: number | null;
  salaryMaxInr: number | null;
  salaryText: string | null;
  postedAt: Date | null;
  contentHash: string;
  /** Not in India / not remote-open-to-India → caller should skip storing. */
  inScope: boolean;
  rejectReason: string | null;
};

const EMPLOYMENT_MAP: Array<[RegExp, string]> = [
  [/intern/i, "INTERN"],
  [/part[\s-]?time/i, "PART_TIME"],
  [/contract|contractor|freelance|temporary|temp\b|fixed[\s-]?term/i, "CONTRACTOR"],
  [/full[\s-]?time|permanent|regular|fulltime/i, "FULL_TIME"],
];

export function normalizeEmploymentType(raw: string | null | undefined, title: string): string | null {
  const hay = `${raw ?? ""} ${/\bintern(ship)?\b/i.test(title) ? "intern" : ""}`;
  for (const [re, v] of EMPLOYMENT_MAP) if (re.test(hay)) return v;
  return raw ? "OTHER" : null;
}

/** Stable per-job URL slug: "backend-engineer-razorpay-k3x9a2b". */
export function jobSlug(title: string, companySlugOrName: string, ats: string, externalId: string, companyKey: string | number): string {
  const base = slugify(`${title} ${companySlugOrName}`, 70) || "job";
  return `${base}-${shortHash(`${companyKey}|${ats}|${externalId}`)}`;
}

export function enrichJob(raw: RawJob, ats: Ats, company: CompanyContext): EnrichedJob {
  const title = raw.title.replace(/\s+/g, " ").trim();
  const descriptionText = (raw.descriptionText?.trim() ? raw.descriptionText.slice(0, 20_000) : htmlToText(raw.descriptionHtml, 20_000))
    .replace(/\r/g, "")
    .trim();
  const descShort = descriptionText.length > 5000 ? descriptionText.slice(0, 5000).replace(/\s+\S*$/, "") + "…" : descriptionText;

  const loc = classifyLocation({
    locations: raw.locations,
    countryCodes: raw.countryCodes,
    isRemote: raw.isRemote,
    workplaceType: raw.workplaceType,
    indiaPresence: company.indiaPresence,
  });

  const exp = parseExperience(title, descriptionText);
  const role = classifyRole(title, raw.department);
  const skills = extractSkills(title, descriptionText);

  const fromField = parseSalary(raw.salaryText, { inrOnly: true });
  const sal = fromField.min ? fromField : parseSalary(descriptionText, { requireContext: true, inrOnly: true });

  const workplaceType: WorkplaceType | null =
    raw.workplaceType ?? (loc.isRemote ? "remote" : /\bhybrid\b/i.test(raw.locations.join(" ")) ? "hybrid" : null);

  const rejectReason = scamCheck({
    title,
    applyUrl: raw.applyUrl,
    description: descriptionText,
    companyDomain: company.domain,
    companyType: company.companyType,
    trustedSource: ats !== "other",
  });

  // ENRICH_VERSION is part of the hash: bumping it re-tags every job on the next crawl.
  const contentHash = sha256(
    JSON.stringify([ENRICH_VERSION, title, descriptionText, raw.applyUrl, raw.locations, raw.salaryText ?? null, raw.employmentType ?? null]),
  );

  return {
    ats,
    externalId: raw.externalId,
    slug: jobSlug(title, company.slug ?? company.name, ats, raw.externalId, company.id ?? company.name),
    title,
    titleNormalized: normalizeTitle(title),
    descriptionText: descShort,
    applyUrl: raw.applyUrl,
    locations: raw.locations.slice(0, 30),
    cityNormalized: loc.cities,
    country: loc.country,
    isRemote: loc.isRemote,
    workplaceType,
    employmentType: normalizeEmploymentType(raw.employmentType, title),
    department: raw.department ?? null,
    experienceMin: exp.min,
    experienceMax: exp.max,
    experienceBand: exp.band,
    isFresherFriendly: exp.fresherFriendly,
    roleCategory: role.category,
    roleFamily: role.family,
    skills,
    salaryMinInr: sal.min,
    salaryMaxInr: sal.max,
    salaryText: sal.text ?? raw.salaryText ?? null,
    postedAt: raw.postedAt && !Number.isNaN(raw.postedAt.getTime()) ? raw.postedAt : null,
    contentHash,
    inScope: loc.keep,
    rejectReason,
  };
}

/** Add ?utm_source=job95 unless the URL already has query params that could break. */
export function withUtm(url: string): string {
  try {
    const u = new URL(url);
    if (u.searchParams.has("utm_source")) return url;
    // Some ATS links carry signed / positional params — leave those alone.
    if ([...u.searchParams.keys()].some((k) => /token|signature|sig|hash/i.test(k))) return url;
    u.searchParams.set("utm_source", "job95");
    return u.toString();
  } catch {
    return url;
  }
}
