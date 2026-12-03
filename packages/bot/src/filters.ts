/** Subscriber filters: option lists for the setup keyboards, SQL matching, human summary. */
import { ROLE_FAMILY_LABELS, jobRequirements, jobSnippet, type JobCard, type RoleFamily } from "@job95/core";
import { EXP_LEVEL_LABEL, expConditions } from "@job95/db/levels";
import { companies, jobs, type SubscriberFilters } from "@job95/db/schema";
import { and, eq, inArray, or, sql, type SQL } from "drizzle-orm";

export type Option = { value: string; label: string };

export const CATEGORY_OPTIONS: Option[] = [
  { value: "tech", label: "💻 Tech" },
  { value: "semi_tech", label: "🧩 Semi-tech" },
  { value: "non_tech", label: "📋 Non-tech" },
];

const FAMILIES: RoleFamily[] = ["swe", "frontend", "backend", "fullstack", "mobile", "data", "ml", "devops", "qa", "security", "embedded", "product", "design", "analyst", "support", "sales_eng"];
export const FAMILY_OPTIONS: Option[] = FAMILIES.map((f) => ({ value: f, label: ROLE_FAMILY_LABELS[f] }));

/** Fine-grained up to 4 years, where most of our users are. Older subscribers may still hold "0-2" etc. */
export const EXPERIENCE_OPTIONS: Option[] = [
  { value: "fresher", label: "🎓 Fresher" },
  { value: "0-1", label: "0–1 yr" },
  { value: "1-2", label: "1–2 yrs" },
  { value: "2-3", label: "2–3 yrs" },
  { value: "3-4", label: "3–4 yrs" },
  { value: "5+", label: "5+ yrs" },
];
const LEGACY_EXP_OPTIONS: Option[] = (["0-2", "2-5", "5-10", "10+", "early"] as const).map((v) => ({ value: v, label: EXP_LEVEL_LABEL[v] }));

/** City picks; "ncr" expands to Delhi + Gurugram + Noida. "remote" sets remote_ok. */
export const CITY_OPTIONS: Option[] = [
  { value: "bengaluru", label: "Bengaluru" },
  { value: "hyderabad", label: "Hyderabad" },
  { value: "pune", label: "Pune" },
  { value: "mumbai", label: "Mumbai" },
  { value: "chennai", label: "Chennai" },
  { value: "ncr", label: "Delhi NCR" },
  { value: "kolkata", label: "Kolkata" },
  { value: "ahmedabad", label: "Ahmedabad" },
  { value: "kochi", label: "Kochi" },
  { value: "remote", label: "🌍 Remote" },
];
export const NCR = ["delhi", "gurugram", "noida"];

export const COMPANY_TYPE_OPTIONS: Option[] = [
  { value: "startup", label: "🚀 Startup" },
  { value: "product", label: "📦 Product" },
  { value: "mnc", label: "🏢 MNC" },
  { value: "service", label: "🛠 IT Services" },
];

export const EXTRA_OPTIONS: Option[] = [
  { value: "only_hot", label: "🔥 Only recently funded" },
  { value: "only_yc", label: "🅨 Only YC companies" },
];

/** Default categories when the user picked none: tech + semi-tech (non-tech only on opt-in). */
export function effectiveCategories(f: SubscriberFilters) {
  return f.role_categories?.length ? f.role_categories : (["tech", "semi_tech"] as const);
}

/** SQL conditions for jobs matching a subscriber's filters (jobs must be joined with companies). */
export function filterConditions(f: SubscriberFilters): SQL[] {
  const conds: SQL[] = [eq(jobs.status, "open"), inArray(jobs.roleCategory, [...effectiveCategories(f)])];
  if (f.role_families?.length) conds.push(inArray(jobs.roleFamily, f.role_families));
  const exp = expConditions(f.experience_bands ?? []);
  if (exp) conds.push(exp);
  if (f.cities?.length) {
    const cityMatch = sql`${jobs.cityNormalized} && ${sql`array[${sql.join(f.cities.map((c) => sql`${c}`), sql`, `)}]::text[]`}`;
    conds.push(f.remote_ok ? (or(cityMatch, eq(jobs.isRemote, true)) as SQL) : cityMatch);
  } else if (f.remote_ok) {
    conds.push(eq(jobs.isRemote, true));
  }
  if (f.company_types?.length) conds.push(inArray(companies.companyType, f.company_types));
  if (f.only_hot) conds.push(eq(companies.isHot, true));
  if (f.only_yc) conds.push(eq(companies.isYc, true));
  return conds;
}

export const jobCardColumns = {
  id: jobs.id,
  slug: jobs.slug,
  title: jobs.title,
  companyName: companies.name,
  companyType: companies.companyType,
  isYc: companies.isYc,
  isHot: companies.isHot,
  cityNormalized: jobs.cityNormalized,
  isRemote: jobs.isRemote,
  experienceMin: jobs.experienceMin,
  experienceMax: jobs.experienceMax,
  experienceBand: jobs.experienceBand,
  isFresherFriendly: jobs.isFresherFriendly,
  roleCategory: jobs.roleCategory,
  salaryMinInr: jobs.salaryMinInr,
  salaryMaxInr: jobs.salaryMaxInr,
  firstSeenAt: jobs.firstSeenAt,
  postedAt: jobs.postedAt,
  applyUrl: jobs.applyUrl,
  companySlug: companies.slug,
  ycBatch: companies.ycBatch,
  workplaceType: jobs.workplaceType,
  employmentType: jobs.employmentType,
  roleFamily: jobs.roleFamily,
  skills: jobs.skills,
  descriptionText: jobs.descriptionText,
};

/** Normalise driver output (neon-http may return timestamps as strings) and derive the summary. */
export function toCard(r: Record<string, unknown>): JobCard {
  const d = (v: unknown) => (v instanceof Date ? v : v ? new Date(String(v)) : null);
  const { descriptionText, ...rest } = r;
  return {
    ...(rest as unknown as JobCard),
    firstSeenAt: d(r.firstSeenAt) ?? new Date(),
    postedAt: d(r.postedAt),
    snippet: jobSnippet(typeof descriptionText === "string" ? descriptionText : null, 220),
    requirements: jobRequirements(typeof descriptionText === "string" ? descriptionText : null),
  };
}

export function andAll(conds: Array<SQL | undefined>): SQL | undefined {
  return and(...conds.filter((c): c is SQL => Boolean(c)));
}

/** Option label without its leading emoji ("💻 Tech" → "Tech"). */
const labelOf = (opts: Option[], v: string) => {
  const label = opts.find((o) => o.value === v)?.label ?? v;
  return label.replace(/^[^\p{L}\p{N}]+/u, "");
};

export function filtersSummary(f: SubscriberFilters, frequency?: string): string {
  const list = (opts: Option[], vals?: string[]) => (vals?.length ? vals.map((v) => labelOf(opts, v)).join(", ") : "Any");
  const cities = [...new Set((f.cities ?? []).map((c) => (NCR.includes(c) ? "ncr" : c)))];
  const lines = [
    `<b>Roles:</b> ${f.role_categories?.length ? list(CATEGORY_OPTIONS, f.role_categories) : "Tech, Semi-tech"}`,
    `<b>Role types:</b> ${list(FAMILY_OPTIONS, f.role_families)}`,
    `<b>Experience:</b> ${list([...EXPERIENCE_OPTIONS, ...LEGACY_EXP_OPTIONS], f.experience_bands)}`,
    `<b>Cities:</b> ${cities.length ? list(CITY_OPTIONS, cities) : "Any"}${f.remote_ok ? " + Remote" : ""}`,
    `<b>Company types:</b> ${list(COMPANY_TYPE_OPTIONS, f.company_types)}`,
  ];
  if (f.only_hot) lines.push("🔥 Only recently funded");
  if (f.only_yc) lines.push("🅨 Only YC companies");
  if (frequency) lines.push(`<b>Alerts:</b> ${frequency === "daily" ? "Daily digest (9:00 IST)" : "Instant (as soon as we find them)"}`);
  return lines.join("\n");
}
