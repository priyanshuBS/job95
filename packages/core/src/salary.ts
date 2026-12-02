/**
 * Salary parser: ₹ / INR / Rs / LPA / lakh / crore / CTC / USD ranges → annual INR min/max.
 * Conservative: only parses text that clearly talks about pay.
 */

export const USD_TO_INR = Number(process.env.USD_TO_INR) || 88;
const EUR_TO_INR = 95;
const GBP_TO_INR = 112;

export type SalaryResult = { min: number | null; max: number | null; text: string | null };

const NONE: SalaryResult = { min: null, max: null, text: null };

const NUM = String.raw`(\d{1,3}(?:,\d{2,3})+(?:\.\d+)?|\d+(?:\.\d+)?)`;
const UNIT = String.raw`\s*(k|m|mn|million|l|lakhs?|lacs?|lpa|cr|crores?)?\b`;

/** Matches "₹18 – 25 LPA", "INR 12,00,000 - 18,00,000", "$120K–$150K", "Rs. 40,000 per month" */
const RANGE_RE = new RegExp(
  String.raw`(₹|inr|rs\.?|\$|usd|us\$|€|eur|£|gbp)?\s*` +
    NUM +
    UNIT +
    String.raw`(?:\s*(?:-|–|—|to)\s*(₹|inr|rs\.?|\$|usd|us\$|€|eur|£|gbp)?\s*` +
    NUM +
    UNIT +
    String.raw`)?` +
    String.raw`\s*(lpa|per\s+annum|p\.?a\.?|annually|/\s*y(ea)?r|a\s+year|per\s+year|ctc|per\s+month|/\s*mo(nth)?|monthly|p\.?m\.?)?`,
  "gi",
);

const PAY_CONTEXT = /(salary|ctc|compensation|pay\s*range|base\s*pay|stipend|lpa|package|remuneration|per\s+annum|ote)/i;

type Currency = "INR" | "USD" | "EUR" | "GBP";

function currencyOf(sym: string | undefined): Currency | null {
  if (!sym) return null;
  const s = sym.toLowerCase().replace(/\.$/, "");
  if (s === "₹" || s === "inr" || s === "rs") return "INR";
  if (s === "$" || s === "usd" || s === "us$") return "USD";
  if (s === "€" || s === "eur") return "EUR";
  if (s === "£" || s === "gbp") return "GBP";
  return null;
}

function unitMultiplier(unit: string | undefined): number {
  const u = (unit ?? "").toLowerCase();
  if (u === "k") return 1e3;
  if (u === "m" || u === "mn" || u === "million") return 1e6;
  if (u === "l" || u.startsWith("lakh") || u.startsWith("lac") || u === "lpa") return 1e5;
  if (u === "cr" || u.startsWith("crore")) return 1e7;
  return 1;
}

function toNumber(s: string): number {
  return Number(s.replace(/,/g, ""));
}

function toInr(amount: number, cur: Currency): number {
  switch (cur) {
    case "USD":
      return amount * USD_TO_INR;
    case "EUR":
      return amount * EUR_TO_INR;
    case "GBP":
      return amount * GBP_TO_INR;
    default:
      return amount;
  }
}

/** Parse a salary string (e.g. from an ATS compensation field). */
export function parseSalary(
  text: string | null | undefined,
  /**
   * inrOnly: ignore USD/EUR/GBP ranges. Foreign ranges in job posts are usually US/EU
   * pay-transparency figures, which would mislead Indian job seekers once converted.
   */
  opts: { requireContext?: boolean; inrOnly?: boolean } = {},
): SalaryResult {
  if (!text) return NONE;
  const src = text.slice(0, 20_000);
  if (opts.requireContext && !PAY_CONTEXT.test(src)) return NONE;

  for (const m of src.matchAll(RANGE_RE)) {
    const [whole, sym1, n1, u1, sym2, n2, u2, period] = m;
    if (!n1) continue;
    const idx = m.index ?? 0;
    if (opts.requireContext) {
      const around = src.slice(Math.max(0, idx - 120), idx + whole.length + 40);
      if (!PAY_CONTEXT.test(around)) continue;
      // Avoid funding / revenue numbers ("raised $50M", "$2B valuation")
      if (/\b(raised|funding|valuation|revenue|arr|series\s+[a-f]|investors?|customers|users)\b/i.test(around)) continue;
    }

    const cur = currencyOf(sym1) ?? currencyOf(sym2) ?? (/(lpa|lakh|lac|crore|\bcr\b|ctc)/i.test(whole) ? "INR" : null);
    if (!cur || (opts.inrOnly && cur !== "INR")) continue;

    const unit1 = u1 ?? u2; // "18 - 25 LPA" → unit applies to both
    const unit2 = u2 ?? u1;
    const per = (period ?? "").toLowerCase();
    const lpa = /lpa/i.test(`${unit1 ?? ""}${unit2 ?? ""}${per}`);
    let a = toNumber(n1) * unitMultiplier(lpa && !unit1 ? "lpa" : unit1);
    let b = n2 ? toNumber(n2) * unitMultiplier(lpa && !unit2 ? "lpa" : unit2) : null;

    const monthly = /month|mo\b|p\.?m/.test(per);
    if (monthly) {
      a *= 12;
      if (b !== null) b *= 12;
    }
    let min = Math.round(toInr(a, cur));
    let max = b !== null ? Math.round(toInr(b, cur)) : null;
    if (max !== null && max < min) [min, max] = [max, min];

    // Sanity: annual INR between ₹50k and ₹20cr.
    if (min < 50_000 || min > 200_000_000) continue;
    if (max !== null && max > 200_000_000) continue;
    return { min, max: max ?? min, text: whole.trim() };
  }
  return NONE;
}

/** "₹18–25 LPA" style label for UI / Telegram. */
export function formatSalaryInr(min: number | null, max: number | null): string | null {
  if (!min && !max) return null;
  const top = Math.max(min ?? 0, max ?? 0);
  const trim = (v: number) => (v >= 10 ? String(Math.round(v)) : v.toFixed(1).replace(/\.0$/, ""));
  // ₹1 Cr+ reads better in crores: "₹1.2–1.5 Cr"
  if (top >= 1e7) {
    const cr = (n: number) => trim(n / 1e7);
    return min && max && min !== max ? `₹${cr(min)}–${cr(max)} Cr` : `₹${cr(top)} Cr`;
  }
  const lpa = (n: number) => trim(n / 1e5);
  if (min && max && min !== max) return `₹${lpa(min)}–${lpa(max)} LPA`;
  return `₹${lpa((min ?? max) as number)} LPA`;
}
