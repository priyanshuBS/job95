/** Experience parser: title + description → years range, band, fresher flag. */
import type { ExperienceBand } from "./types";

export type ExperienceResult = {
  min: number | null;
  max: number | null;
  band: ExperienceBand;
  fresherFriendly: boolean;
  source: "title" | "description" | "keyword" | "none";
};

const FRESHER_TITLE =
  /\b(intern(ship)?|trainee|apprentice|fresher|freshers|new\s*grad(uate)?|graduate\s+(engineer|trainee|program|programme)|campus|entry[\s-]*level|university\s+(grad|hire|recruit)|early\s+career|batch\s*(of\s*)?20\d\d|20\d\d\s*(batch|grads?|graduates?))\b/i;
const FRESHER_DESC =
  /\b(freshers?\s+(are\s+)?(welcome|can\s+apply|eligible)|new\s*grad(uate)?s?\b|recent\s+grad(uate)?s?|entry[\s-]*level|no\s+(prior\s+)?experience\s+(is\s+)?required|0\s*(?:-|–|to)\s*1\s*(years?|yrs?)|batch\s*(of\s*)?20\d\d|20\d\d\s+(batch|pass[\s-]?outs?|graduates?))\b/i;

type TitleRule = { re: RegExp; min: number; max: number | null };

/** Title seniority signals (used when the description has no explicit years). */
const TITLE_RULES: TitleRule[] = [
  { re: /\bassociate\s+product\s+manager\b|\bapm\b/i, min: 0, max: 2 },
  { re: /\b(distinguished|fellow|vp|vice\s+president|head\s+of|director)\b/i, min: 12, max: null },
  { re: /\b(principal|architect)\b/i, min: 10, max: null },
  { re: /\bstaff\b/i, min: 8, max: null },
  { re: /\b(sde|swe|engineer|developer)[\s-]*(iii|3)\b|\bsenior\s+staff\b/i, min: 5, max: 10 },
  // Plain "Manager" is too broad (Account / Assistant / Project Manager) — no guess for it.
  { re: /\b(senior|sr\.?|lead)\b/i, min: 5, max: null },
  { re: /\b(sde|swe|engineer|developer|analyst)[\s-]*(ii|2)\b/i, min: 2, max: 5 },
  { re: /\b(sde|swe|engineer|developer|analyst|associate)[\s-]*(i|1)\b|\b(junior|jr\.?|associate)\b/i, min: 0, max: 2 },
];

const YEARS_RE =
  /(\d{1,2}(?:\.\d)?)\s*(?:\+|plus|or\s+more|or\s+above)?\s*(?:(?:-|–|—|to)\s*(\d{1,2})\s*\+?\s*)?(?:years?|yrs?)\b/gi;
const EXP_CONTEXT = /experience|exp\b|working|industry|professional|hands[\s-]?on|background|track\s+record/i;
/** "8+ years designing…", "3 years in frontend", "5 years as an SRE": the words right after imply experience. */
const AFTER_YEARS =
  /^['’]?\s*(in|as|of|with|on|at|across|building|designing|developing|leading|managing|working|writing|shipping|running|owning|delivering|hands|professional|industry|relevant|related|post)\b/i;

/** Find explicit "N years" / "N-M years" mentions tied to experience wording. */
export function yearsFromText(text: string): { min: number; max: number | null } | null {
  if (!text) return null;
  let best: { min: number; max: number | null } | null = null;
  for (const m of text.matchAll(YEARS_RE)) {
    const idx = m.index ?? 0;
    const window = text.slice(Math.max(0, idx - 80), idx + m[0].length + 80);
    const after = text.slice(idx + m[0].length, idx + m[0].length + 30);
    // A range ("3 to 5 years", "07 - 10 years") in a job post is almost always the required experience.
    if (!EXP_CONTEXT.test(window) && !m[2] && !AFTER_YEARS.test(after)) continue;
    // ignore things like "5 years old company", "over 20 years of history"
    if (/\b(company|founded|history|old|since|serving|legacy|anniversary)\b/i.test(text.slice(idx, idx + m[0].length + 30))) continue;
    const min = Math.floor(Number(m[1]));
    const max = m[2] ? Number(m[2]) : null;
    if (!Number.isFinite(min) || min > 25) continue;
    if (max !== null && (max < min || max > 30)) continue;
    // Keep the most lenient (lowest) requirement — "3+ years … 5+ years preferred".
    if (!best || min < best.min) best = { min, max };
  }
  return best;
}

export function bandFor(min: number | null, max: number | null, fresherKeyword = false): ExperienceBand {
  if (fresherKeyword && (min === null || min <= 1)) return "fresher";
  if (min === null) return "unknown";
  if (min === 0 && max !== null && max <= 1) return "fresher";
  if (min < 2) return "0-2";
  if (min < 5) return "2-5";
  if (min < 10) return "5-10";
  return "10+";
}

export function parseExperience(title: string, description = ""): ExperienceResult {
  const t = title || "";
  const titleFresher = FRESHER_TITLE.test(t);
  if (titleFresher) {
    const y = yearsFromText(t);
    return { min: 0, max: y?.max ?? 1, band: "fresher", fresherFriendly: true, source: "keyword" };
  }

  const titleYears = yearsFromText(t.replace(/\b(years?|yrs?)\b/i, "years experience"));
  if (titleYears) return finish(titleYears.min, titleYears.max, false, "title");

  const descYears = yearsFromText(description.slice(0, 8000));
  const descFresher = FRESHER_DESC.test(description.slice(0, 8000));
  if (descYears) {
    // A "Senior / Lead / Staff" title can't be a 0-year role, whatever stray number the text contains.
    const seniorRule = TITLE_RULES.find((r) => r.re.test(t) && r.min >= 5);
    if (seniorRule && descYears.min < 3) return finish(seniorRule.min, seniorRule.max, false, "title");
    return finish(descYears.min, descYears.max, descFresher && descYears.min <= 1, "description");
  }

  const rule = TITLE_RULES.find((r) => r.re.test(t));
  if (rule) return finish(rule.min, rule.max, false, "title");

  if (descFresher) return finish(0, 1, true, "keyword");
  return { min: null, max: null, band: "unknown", fresherFriendly: false, source: "none" };
}

function finish(min: number, max: number | null, fresher: boolean, source: ExperienceResult["source"]): ExperienceResult {
  const band = bandFor(min, max, fresher);
  return { min, max, band, fresherFriendly: band === "fresher" || min <= 1, source };
}
