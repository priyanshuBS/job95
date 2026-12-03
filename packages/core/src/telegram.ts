/**
 * Telegram presentation helpers (pure): HTML escaping, "posted Xh ago", job post layout,
 * channel ranking, deep-link → filters. Used by the bot and the notify worker.
 */
import { withUtm } from "./enrich";
import { cityName } from "./location";
import { formatSalaryInr } from "./salary";
import { EMPLOYMENT_LABEL, WORKPLACE_LABEL } from "./snippet";
import type { CompanyType, ExperienceBand, RoleCategory } from "./types";

export type JobCard = {
  id: number;
  slug: string;
  title: string;
  companyName: string;
  companyType: CompanyType;
  isYc: boolean;
  isHot: boolean;
  cityNormalized: string[];
  isRemote: boolean;
  experienceMin: number | null;
  experienceMax: number | null;
  experienceBand: ExperienceBand;
  isFresherFriendly: boolean;
  roleCategory: RoleCategory;
  salaryMinInr: number | null;
  salaryMaxInr: number | null;
  firstSeenAt: Date;
  postedAt: Date | null;
  applyUrl: string;
  /* Richer details (optional so older callers still type-check). */
  companySlug?: string;
  ycBatch?: string | null;
  workplaceType?: string | null;
  employmentType?: string | null;
  roleFamily?: string;
  skills?: string[];
  /** Short summary from jobSnippet(). */
  snippet?: string | null;
  /** Up to 3 "you should have" points from jobRequirements(). */
  requirements?: string[];
};

export function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/**
 * Freshness shown to users. Normally first_seen_at (when Job95 found it); if the employer's
 * own timestamp is *older* (e.g. a newly added company), show that instead — never overstate freshness.
 */
export function freshnessDate(j: Pick<JobCard, "firstSeenAt" | "postedAt">): Date {
  return j.postedAt && j.postedAt.getTime() < j.firstSeenAt.getTime() ? j.postedAt : j.firstSeenAt;
}

export function timeAgo(date: Date, now = new Date()): string {
  const mins = Math.max(0, Math.round((now.getTime() - date.getTime()) / 60_000));
  if (mins < 60) return mins <= 1 ? "just now" : `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return `${Math.round(days / 30)}mo ago`;
}

export const COMPANY_TYPE_LABEL: Record<CompanyType, string> = {
  startup: "Startup",
  product: "Product",
  service: "Service",
  mnc: "MNC",
  unknown: "",
};

export function experienceLabel(j: Pick<JobCard, "experienceBand" | "experienceMin" | "experienceMax">): string | null {
  if (j.experienceBand === "fresher") return "Fresher";
  if (j.experienceMin === null) return null;
  if (j.experienceMax !== null && j.experienceMax !== j.experienceMin) return `${j.experienceMin}–${j.experienceMax} yrs`;
  return `${j.experienceMin}+ yrs`;
}

export function locationLabel(j: Pick<JobCard, "cityNormalized" | "isRemote">): string {
  const cities = j.cityNormalized.map(cityName);
  const shown = cities.slice(0, 2).join(", ") + (cities.length > 2 ? ` +${cities.length - 2}` : "");
  if (j.isRemote) return shown ? `${shown} / Remote` : "Remote (India)";
  return shown || "India";
}

export function siteUrl(): string | null {
  const u = process.env.SITE_URL?.trim();
  return u ? u.replace(/\/$/, "") : null;
}

export function jobPageUrl(slug: string): string | null {
  const s = siteUrl();
  return s ? `${s}/jobs/${slug}` : null;
}

const tagify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");

/** Up to 4 searchable channel hashtags: role, level, city/remote, company. */
export function jobHashtags(j: JobCard): string[] {
  const tags: string[] = [];
  const fam = j.roleFamily && j.roleFamily !== "other" ? j.roleFamily.replace("_", "") : null;
  if (fam) tags.push(fam === "swe" ? "sde" : fam);
  if (j.employmentType === "INTERN") tags.push("internship");
  else if (j.isFresherFriendly) tags.push("fresher");
  if (j.isRemote) tags.push("remote");
  else if (j.cityNormalized[0]) tags.push(j.cityNormalized[0]);
  tags.push(tagify(j.companyName));
  return [...new Set(tags.filter(Boolean))].slice(0, 4).map((t) => `#${t}`);
}

/**
 * Channel / alert message body (HTML parse mode). One fact per line; the details sit in an
 * expandable quote so the feed stays scannable:
 *
 *   🟢 NEW · 2h ago  ·  🔥 Recently funded
 *
 *   💼 <b>Backend Engineer (SDE-1)</b>
 *   🏢 <b>Razorpay</b> · Product company
 *
 *   📍 Bengaluru · Hybrid
 *   🎓 0–2 yrs · Fresher-friendly
 *   💰 ₹18–25 LPA
 *   🕒 Full-time
 *   🛠 Go · PostgreSQL · Kafka · AWS · Redis
 *
 *   ┃ 📝 About the role
 *   ┃ Build payment APIs used by millions of merchants.
 *   ┃ ✅ You should have
 *   ┃ • 1+ years with Go or Java …
 *
 *   #backend #fresher #bengaluru #razorpay
 */
export function formatJobPost(j: JobCard, now = new Date()): string {
  const fresh = freshnessDate(j);
  const ageHours = (now.getTime() - fresh.getTime()) / 3_600_000;
  const head = ageHours <= 24 ? `🟢 <b>NEW</b> · ${timeAgo(fresh, now)}` : `🕒 Posted ${timeAgo(fresh, now)}`;

  const flags: string[] = [];
  if (j.isHot) flags.push("🔥 Recently funded");
  if (j.isYc) flags.push(j.ycBatch ? `YC ${j.ycBatch}` : "YC");

  const type = COMPANY_TYPE_NAME[j.companyType];
  const work = j.workplaceType ? WORKPLACE_LABEL[j.workplaceType] : null;
  const loc = locationLabel(j);
  const locLine = work && !(work === "Remote" && /Remote/.test(loc)) ? `${loc} · ${work}` : loc;
  const exp = experienceLabel(j);
  const fresherNote = j.isFresherFriendly && j.experienceBand !== "fresher" ? "Fresher-friendly" : null;
  const emp = j.employmentType ? EMPLOYMENT_LABEL[j.employmentType] : null;
  const salary = formatSalaryInr(j.salaryMinInr, j.salaryMaxInr);
  const skills = (j.skills ?? []).slice(0, 5);

  const lines = [
    head + (flags.length ? `  ·  ${flags.join(" · ")}` : ""),
    "",
    `💼 <b>${escapeHtml(j.title)}</b>`,
    `🏢 <b>${escapeHtml(j.companyName)}</b>${type ? ` · ${type}` : ""}`,
    "",
    `📍 ${escapeHtml(locLine)}`,
  ];
  if (exp || fresherNote) lines.push(`🎓 ${[exp, fresherNote].filter(Boolean).join(" · ")}`);
  if (salary) lines.push(`💰 ${salary}`);
  if (emp) lines.push(`🕒 ${emp}`);
  if (skills.length) lines.push(`🛠 ${skills.map(escapeHtml).join(" · ")}`);

  const details: string[] = [];
  if (j.snippet) details.push(`📝 <b>About the role</b>\n${escapeHtml(j.snippet)}`);
  if (j.requirements?.length) details.push(`✅ <b>You should have</b>\n${j.requirements.map((r) => `• ${escapeHtml(r)}`).join("\n")}`);
  if (details.length) lines.push("", `<blockquote expandable>${details.join("\n\n")}</blockquote>`);

  lines.push("", jobHashtags(j).join(" "));
  return lines.join("\n");
}

const COMPANY_TYPE_NAME: Partial<Record<CompanyType, string>> = {
  startup: "Startup",
  product: "Product company",
  mnc: "MNC",
  service: "IT services",
};

/** One line per job for grouped alert messages. */
export function formatJobLine(j: JobCard, now = new Date()): string {
  const exp = experienceLabel(j);
  return [
    `• <a href="${escapeHtml(withUtm(j.applyUrl))}">${escapeHtml(j.title)}</a> — ${escapeHtml(j.companyName)}`,
    `   📍 ${escapeHtml(locationLabel(j))}${exp ? ` • 🎓 ${exp}` : ""} • ${timeAgo(freshnessDate(j), now)}`,
  ].join("\n");
}

/** Channel priority: fresher-friendly, hot/funded, YC, big product companies, tech, salary, recency. */
export function channelScore(j: JobCard, now = new Date()): number {
  let s = 0;
  // Most of our audience is fresher to 4 years: rank those roles first.
  if (j.experienceBand === "fresher" || j.experienceMin === 0) s += 60;
  else if (j.isFresherFriendly) s += 50;
  else if (j.experienceMin !== null && j.experienceMin <= 4) s += 35 - j.experienceMin * 5;
  else if (j.experienceMin !== null && j.experienceMin >= 8) s -= 15;
  if (j.isHot) s += 40;
  if (j.isYc) s += 30;
  if (j.companyType === "product" || j.companyType === "mnc") s += 20;
  if (j.companyType === "startup") s += 15;
  if (j.roleCategory === "tech") s += 15;
  if (j.salaryMinInr) s += 10;
  const hours = (now.getTime() - freshnessDate(j).getTime()) / 3_600_000;
  s += Math.max(0, 24 - hours); // fresher posts first
  return s;
}

/* ------------------------------------------------------------- deep links */

export type DeepLinkFilters = {
  role_categories?: RoleCategory[];
  role_families?: string[];
  experience_bands?: string[];
  cities?: string[];
  remote_ok?: boolean;
  company_types?: CompanyType[];
  only_hot?: boolean;
  only_yc?: boolean;
};

const DEEP_TOKENS: Record<string, (f: DeepLinkFilters) => void> = {
  fresher: (f) => (f.experience_bands = [...(f.experience_bands ?? []), "fresher", "0-1"]),
  junior: (f) => (f.experience_bands = [...(f.experience_bands ?? []), "0-1", "1-2"]),
  early: (f) => (f.experience_bands = [...(f.experience_bands ?? []), "fresher", "0-1", "1-2", "2-3", "3-4"]),
  mid: (f) => (f.experience_bands = [...(f.experience_bands ?? []), "2-3", "3-4"]),
  senior: (f) => (f.experience_bands = [...(f.experience_bands ?? []), "5+"]),
  remote: (f) => (f.remote_ok = true),
  tech: (f) => (f.role_categories = [...(f.role_categories ?? []), "tech"]),
  semitech: (f) => (f.role_categories = [...(f.role_categories ?? []), "semi_tech"]),
  yc: (f) => (f.only_yc = true),
  funded: (f) => (f.only_hot = true),
  startup: (f) => (f.company_types = [...(f.company_types ?? []), "startup"]),
  product: (f) => (f.company_types = [...(f.company_types ?? []), "product"]),
  mnc: (f) => (f.company_types = [...(f.company_types ?? []), "mnc"]),
};

const CITY_TOKENS: Record<string, string[]> = {
  blr: ["bengaluru"], bangalore: ["bengaluru"], bengaluru: ["bengaluru"],
  hyd: ["hyderabad"], hyderabad: ["hyderabad"],
  pune: ["pune"], mumbai: ["mumbai"], bom: ["mumbai"],
  chennai: ["chennai"], maa: ["chennai"],
  delhi: ["delhi", "gurugram", "noida"], ncr: ["delhi", "gurugram", "noida"],
  gurugram: ["gurugram"], gurgaon: ["gurugram"], noida: ["noida"],
  kolkata: ["kolkata"], ahmedabad: ["ahmedabad"], kochi: ["kochi"],
};

const FAMILY_TOKENS = new Set(["swe", "frontend", "backend", "fullstack", "mobile", "data", "ml", "devops", "qa", "security", "product", "design", "analyst", "support"]);

/** "fresher_blr", "backend_hyd_remote" → filters. Unknown tokens are ignored. */
export function parseDeepLink(payload: string | undefined | null): DeepLinkFilters | null {
  if (!payload) return null;
  const f: DeepLinkFilters = {};
  let any = false;
  for (const tok of payload.toLowerCase().split(/[_\-.]+/).filter(Boolean)) {
    if (DEEP_TOKENS[tok]) {
      DEEP_TOKENS[tok](f);
      any = true;
    } else if (CITY_TOKENS[tok]) {
      f.cities = [...new Set([...(f.cities ?? []), ...CITY_TOKENS[tok]])];
      any = true;
    } else if (FAMILY_TOKENS.has(tok)) {
      f.role_families = [...(f.role_families ?? []), tok];
      any = true;
    }
  }
  if (f.experience_bands) f.experience_bands = [...new Set(f.experience_bands)];
  return any ? f : null;
}
