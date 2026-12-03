/**
 * Experience levels used by the site filters, the bot and the channel.
 *
 * Most job seekers on Job95 are freshers or have 0–4 years of experience, so the levels are fine-grained at the
 * start of a career. A level matches on the job's *minimum* required years (what the employer asks for).
 * Older URLs and saved bot filters use the coarse bands ("0-2", "2-5", "5-10", "10+"); they still work.
 */
import { or, sql, type SQL } from "drizzle-orm";
import { jobs } from "./schema";

export const EXP_LEVELS = ["fresher", "0-1", "1-2", "2-3", "3-4", "5+"] as const;
export type ExpLevel = (typeof EXP_LEVELS)[number];

/** Not shown as a picker option: a shortcut for "Fresher to 4 years" (home page, channel). */
export const EARLY = "early" as const;
export const LEGACY_BANDS = ["0-2", "2-5", "5-10", "10+"] as const;

export const EXP_FILTER_VALUES = [...EXP_LEVELS, EARLY, ...LEGACY_BANDS] as const;
export type ExpFilter = (typeof EXP_FILTER_VALUES)[number];

export const EXP_LEVEL_LABEL: Record<ExpFilter, string> = {
  fresher: "Fresher",
  "0-1": "0–1 yr",
  "1-2": "1–2 yrs",
  "2-3": "2–3 yrs",
  "3-4": "3–4 yrs",
  "5+": "5+ yrs",
  early: "0–4 yrs",
  "0-2": "0–2 yrs",
  "2-5": "2–5 yrs",
  "5-10": "5–10 yrs",
  "10+": "10+ yrs",
};

export const isExpFilter = (v: unknown): v is ExpFilter => typeof v === "string" && (EXP_FILTER_VALUES as readonly string[]).includes(v);

/** Range of the job's minimum required years for each level (inclusive). null = open-ended. */
const RANGE: Record<Exclude<ExpFilter, "fresher">, [number, number | null]> = {
  "0-1": [0, 1],
  "1-2": [1, 2],
  "2-3": [2, 3],
  "3-4": [3, 4],
  "5+": [5, null],
  early: [0, 4],
  "0-2": [0, 1],
  "2-5": [2, 4],
  "5-10": [5, 9],
  "10+": [10, null],
};

/** Pure version of the SQL below (used by tests and in-memory filtering). */
export function matchesExp(j: { experienceBand: string; experienceMin: number | null; isFresherFriendly?: boolean }, level: ExpFilter): boolean {
  const fresher = j.experienceBand === "fresher";
  if (level === "fresher") return fresher || j.experienceMin === 0;
  const [lo, hi] = RANGE[level];
  if (lo === 0 && fresher) return true;
  if (j.experienceMin === null) return false;
  return j.experienceMin >= lo && (hi === null || j.experienceMin <= hi);
}

/** SQL condition on `jobs` for one level. */
export function expCondition(level: ExpFilter): SQL {
  const fresher = sql`${jobs.experienceBand} = 'fresher'`;
  if (level === "fresher") return or(fresher, sql`${jobs.experienceMin} = 0`) as SQL;
  const [lo, hi] = RANGE[level];
  const range = hi === null ? sql`${jobs.experienceMin} >= ${lo}` : sql`${jobs.experienceMin} between ${lo} and ${hi}`;
  return lo === 0 ? (or(fresher, range) as SQL) : range;
}

/** OR of several levels (bot filters). */
export function expConditions(levels: readonly string[]): SQL | undefined {
  const valid = levels.filter(isExpFilter);
  if (!valid.length) return undefined;
  return or(...valid.map(expCondition));
}

/** Early career = fresher up to 4 years. Used to rank the channel and the home page. */
export const isEarlyCareer = (j: { experienceBand: string; experienceMin: number | null }) => matchesExp(j, EARLY);
