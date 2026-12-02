/**
 * Scam / quality filter. Returns a reject reason or null.
 * With ATS-only sources this should almost never fire, but later sources need it.
 */
import type { CompanyType } from "./types";

export const ATS_HOSTS = [
  /(^|\.)greenhouse\.io$/i,
  /(^|\.)lever\.co$/i,
  /(^|\.)ashbyhq\.com$/i,
  /(^|\.)myworkdayjobs\.com$/i,
  /(^|\.)myworkdaysite\.com$/i,
  /(^|\.)smartrecruiters\.com$/i,
  /(^|\.)successfactors\.(com|eu)$/i,
  /(^|\.)sapsf\.(com|eu)$/i,
];

const MULTI_PART_TLDS = new Set(["co.in", "co.uk", "com.au", "co.jp", "com.sg", "com.br", "co.nz", "org.in", "net.in", "firm.in", "gen.in", "ind.in", "ac.in", "com.cn", "co.za"]);

/** "careers.foo.co.in" → "foo.co.in" */
export function registrableDomain(host: string): string {
  const h = host.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
  const parts = h.split(".");
  if (parts.length <= 2) return h;
  const last2 = parts.slice(-2).join(".");
  if (MULTI_PART_TLDS.has(last2)) return parts.slice(-3).join(".");
  return last2;
}

function hostOf(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    return u.hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function isAtsHost(host: string): boolean {
  return ATS_HOSTS.some((re) => re.test(host));
}

const NEGATION = /\b(never|not|no|don['’]?t|do\s+not|doesn['’]?t|does\s+not|won['’]?t|will\s+not|without|free\s+of\s+(cost|charge)|beware|fraud(ulent)?|scam|caution|disclaimer)\b/i;

const FEE_RE =
  /\b(registration\s+(fee|charges?|amount)|security\s+deposit|refundable\s+deposit|processing\s+fee|training\s+fee|joining\s+fee|pay\s+(a\s+)?(fee|deposit)\s+to|pay\s+to\s+apply|application\s+fee|kit\s+charges?|document(ation)?\s+(verification\s+)?(fee|charges?))\b/i;
/** A fee sentence only counts if it asks the *candidate* to pay. */
const CANDIDATE_PAYS = /\b(pay|paid|deposit|candidates?|applicants?|you|your|rs\.?|inr)\b|₹/i;
const EARN_RE = /\bearn\s+(up\s*to\s+)?(₹|rs\.?|inr|\$)\s*[\d,]+\s*(\/|per|a|each)\s*(day|task|hour|click|form|page)\b/i;
const CHAT_ONLY_RE =
  /\b(whats\s*app|telegram)\b[^.\n]{0,60}(\+?\d[\d\s-]{8,}|only|contact|message|dm|ping|reach)|\b(contact|message|dm|ping|reach)\b[^.\n]{0,40}\b(whats\s*app|telegram)\b/i;
const FREEMAIL_RE = /[a-z0-9._%+-]+@(gmail|yahoo|hotmail|outlook|rediffmail|ymail|live|protonmail)\.(com|co\.in|in)\b/i;

/** Split into sentences and return true if any non-negated sentence matches. */
function affirmativeMatch(text: string, re: RegExp, also?: RegExp): boolean {
  for (const sentence of text.split(/(?<=[.!?\n])\s+/)) {
    if (re.test(sentence) && !NEGATION.test(sentence) && (!also || also.test(sentence))) return true;
  }
  return false;
}

export type ScamInput = {
  title: string;
  applyUrl: string;
  description: string;
  companyDomain?: string | null;
  companyType?: CompanyType;
  /** Job came straight from the employer's own ATS board: the board owner set the URL. */
  trustedSource?: boolean;
};

export function scamCheck(j: ScamInput): string | null {
  if (!j.title?.trim()) return "missing_title";
  if (!j.applyUrl?.trim()) return "missing_apply_url";
  const host = hostOf(j.applyUrl);
  if (!host) return "invalid_apply_url";

  if (!j.trustedSource && !isAtsHost(host) && j.companyDomain) {
    const want = registrableDomain(j.companyDomain.replace(/^https?:\/\//, "").split("/")[0] ?? "");
    if (want && registrableDomain(host) !== want) return "apply_domain_mismatch";
  }

  const text = `${j.title}\n${j.description}`;
  if (affirmativeMatch(text, FEE_RE, CANDIDATE_PAYS)) return "asks_for_fee";
  if (affirmativeMatch(text, EARN_RE)) return "earn_per_task";
  if (affirmativeMatch(text, CHAT_ONLY_RE)) return "chat_app_contact";
  const bigBrand = j.companyType === "mnc" || j.companyType === "service" || j.companyType === "product";
  if (bigBrand && affirmativeMatch(text, FREEMAIL_RE)) return "freemail_recruiter";
  return null;
}
