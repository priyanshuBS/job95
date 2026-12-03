/**
 * Funding-news extraction (rules only; an LLM can be layered on later).
 * Headline → { company, amount, round, investors }. Conservative: returns null when unsure.
 */
import { USD_TO_INR } from "./salary";

export type FundingParse = {
  company: string;
  amountUsd: number | null;
  amountText: string | null;
  round: string | null;
  investors: string[];
  /** 0–1: how complete / unambiguous the extraction is. */
  confidence: number;
};

const VERBS = "raises|raised|secures|secured|bags|bagged|nets|netted|lands|landed|closes|closed|gets|receives|picks up|mops up|grabs";
const AMOUNT = String.raw`(?:US)?(?:\$|USD|Rs\.?|INR|₹)\s?[\d.,]+\s?(?:Mn|M|Million|Cr|Crore|B|Bn|Billion|K|Lakh)?\b|[\d.,]+\s?(?:Mn|Million|Cr|Crore|Bn|Billion)\b`;

/** Aggregate / opinion headlines that mention funding but aren't one company's round. */
const SKIP = /\b(startups\s+(raised|raise)|this\s+week|weekly|funding\s+(rebounds|report|tracker|roundup|winter)|top\s+\d+|how\s+to|why\s|investors?\s+bet|ipo\s+(plans|filing)|layoffs?|valuation\s+cut|to\s+raise|plans\s+to|in\s+talks|eyes\s)/i;

/** Descriptors that come before the company name in headlines ("Chip startup Nuvacore"). */
const DESCRIPTOR = new Set(
  "startup startups platform fintech edtech healthtech agritech proptech insurtech legaltech deeptech spacetech cleantech climatetech foodtech saas d2c ev ai gaming indian india exclusive firm company brand unicorn chip home student accommodation loan travel logistics b2b b2c marketplace app based backed led bengaluru mumbai delhi gurugram pune hyderabad chennai noida-based bengaluru-based mumbai-based delhi-based former execs' execs’ execs and the a an of from for in with by quick commerce"
    .split(" "),
);

const ROUND_RE = /\b(pre-?seed|seed|angel|pre-?series\s+[a-h]|series\s+[a-h]\d?|bridge|debt|growth|venture\s+debt)\b/i;

export function normalizeCompanyName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\b(private|pvt|limited|ltd|inc|technologies|technology|labs|ai)\b\.?/g, " ")
    .replace(/[^a-z0-9]/g, "");
}

export function amountToUsd(text: string | null | undefined): number | null {
  if (!text) return null;
  const t = text.replace(/,/g, "").trim();
  const m = t.match(/([\d.]+)\s?(Mn|M|Million|Cr|Crore|B|Bn|Billion|K|Lakh)?/i);
  if (!m) return null;
  const n = Number(m[1]);
  if (!Number.isFinite(n) || n <= 0) return null;
  const unit = (m[2] ?? "").toLowerCase();
  const inr = /₹|rs|inr/i.test(t) || unit === "cr" || unit === "crore" || unit === "lakh";
  let v = n;
  if (unit === "mn" || unit === "m" || unit === "million") v *= 1e6;
  else if (unit === "b" || unit === "bn" || unit === "billion") v *= 1e9;
  else if (unit === "k") v *= 1e3;
  else if (unit === "cr" || unit === "crore") v *= 1e7;
  else if (unit === "lakh") v *= 1e5;
  const usd = inr ? v / USD_TO_INR : v;
  return usd >= 10_000 && usd <= 20e9 ? Math.round(usd) : null;
}

function cleanCompany(before: string): string | null {
  // Drop "Exclusive:", "India:" style prefixes and anything before a dash/colon.
  const tail = before.split(/\s[—–-]\s|:\s/).pop() ?? before;
  // "Anthropic's CFO …" / "Saudi Arabia's Nitx": a possessive means the story is about someone else.
  if (/['’]s\s/.test(tail)) return null;
  const words = tail.replace(/[“”"]/g, "").trim().split(/\s+/);
  // Take the trailing run of name-like words, stopping at a descriptor.
  const out: string[] = [];
  for (let i = words.length - 1; i >= 0; i--) {
    const w = words[i] as string;
    const bare = w.toLowerCase().replace(/[,.]$/, "");
    if (DESCRIPTOR.has(bare) || /-(based|backed|led|focused|first)$/.test(bare)) break;
    if (!/^[A-Z0-9]/.test(w) && !/[A-Z]/.test(w.slice(1))) break; // must look like a name
    out.unshift(w.replace(/,$/, ""));
    if (out.length >= 4) break;
  }
  const name = out.join(" ").replace(/['’]s$/, "").trim();
  return name.length >= 2 && name.length <= 40 && !/^(The|A|An|It|This)$/i.test(name) ? name : null;
}

function investorsFrom(text: string): string[] {
  const m = text.match(/\b(?:led|co-led)\s+by\s+([^,;|–—-]+(?:,\s*[^,;|–—-]+)*)/i) ?? text.match(/\bfrom\s+([A-Z][^;|–—-]+)/);
  if (!m?.[1]) return [];
  return m[1]
    .replace(/\s+(to|for|in|as|amid)\s+.*$/i, "")
    .split(/,\s*|\s+and\s+|\s*&\s*/)
    .map((s) => s.replace(/\s*\(.*$/, "").trim())
    .filter((s) => s.length > 1 && s.length < 50 && /^[A-Z0-9]/.test(s))
    .slice(0, 6);
}

/** Parse one news headline. Returns null for anything that isn't clearly "Company raised money". */
export function parseFundingHeadline(raw: string): FundingParse | null {
  const title = raw.replace(/\s+-\s+[^-]{2,40}$/, "").replace(/&#0?38;|&amp;/g, "&").replace(/\s+/g, " ").trim(); // drop " - Publisher"
  if (SKIP.test(title)) return null;

  // "Navam Capital leads $3 Mn Series A round in NeuralGarage"
  const lead = title.match(new RegExp(String.raw`^(.+?)\s+(?:leads|co-leads)\s+(${AMOUNT})?\s*(.*?)\s*(?:round\s+)?in\s+([A-Z][\w.&'’ -]{1,40})$`, "i"));
  if (lead) {
    const company = cleanCompany(lead[4] as string);
    if (!company) return null;
    const amountText = lead[2]?.trim() ?? null;
    const round = (lead[3] ?? "").match(ROUND_RE)?.[0] ?? null;
    return finish(company, amountText, round, [String(lead[1]).trim()]);
  }

  const m = title.match(new RegExp(String.raw`^(.*?)\s+(?:${VERBS})\s+(?:over\s+|more\s+than\s+|about\s+|around\s+|nearly\s+|close\s+to\s+)?(${AMOUNT})?(.*)$`, "i"));
  if (!m) return null;
  const company = cleanCompany(m[1] as string);
  if (!company) return null;
  const amountText = m[2]?.trim() ?? null;
  const rest = m[3] ?? "";
  if (!amountText && !ROUND_RE.test(rest) && !/\bfunding\b/i.test(rest)) return null;
  const round = rest.match(ROUND_RE)?.[0] ?? null;
  return finish(company, amountText, round, investorsFrom(rest));
}

/** Typical upper bounds per round; anything above is almost certainly a parsing slip. */
const ROUND_MAX_USD: Array<[RegExp, number]> = [
  [/pre-?seed|angel/i, 10e6],
  [/^seed/i, 40e6],
  [/series a/i, 150e6],
];

/** Indian business / startup publishers (to filter global results from "India" news searches). */
const INDIAN_SOURCES =
  /(inc42|entrackr|yourstory|economictimes|economic times|\bet\b|moneycontrol|livemint|\bmint\b|business standard|business-standard|businesstoday|business today|businessline|the hindu|financialexpress|financial express|vccircle|indian startup times|indianstartuptimes|startupstory|medianama|cnbctv18|ndtv|indian express|indianexpress|times of india|timesofindia|deccan herald|deccanherald|outlook|forbes india|fortune india|techcircle|dealstreetasia)/i;
const INDIA_WORDS = /\b(india|indian|bengaluru|bangalore|mumbai|delhi|gurugram|gurgaon|noida|pune|hyderabad|chennai|kolkata|ahmedabad|kochi|jaipur)\b|₹|\brs\.?\s?\d|\bcr(ore)?\b/i;

/** Keep a news item only if it's from an Indian outlet or clearly about India. */
export function isIndiaFunding(title: string, source: string): boolean {
  return INDIAN_SOURCES.test(source) || INDIA_WORDS.test(title);
}

function finish(company: string, amountText: string | null, round: string | null, investors: string[]): FundingParse {
  let amountUsd = amountToUsd(amountText);
  const cap = round ? ROUND_MAX_USD.find(([re]) => re.test(round))?.[1] : undefined;
  if (amountUsd && cap && amountUsd > cap) amountUsd = null;
  const normRound = round ? round.replace(/\s+/g, " ").replace(/^./, (c) => c.toUpperCase()).replace(/series ([a-h])/i, (_, l: string) => `Series ${l.toUpperCase()}`) : null;
  let confidence = 0.5;
  if (amountUsd) confidence += 0.25;
  if (normRound) confidence += 0.15;
  if (investors.length) confidence += 0.1;
  return { company, amountUsd, amountText, round: normRound, investors, confidence: Math.min(1, confidence) };
}
