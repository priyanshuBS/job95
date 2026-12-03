/**
 * One- or two-line summary of a job for cards and Telegram posts.
 * Prefers the "what you'll do / about the role" part of a description and skips
 * company boilerplate ("About Acme: we are a leading…") and legal footers.
 */

const ROLE_HEADING =
  /^(about the (role|job|position|team|opportunity)|the role|role overview|role summary|job (summary|description|overview|purpose)|position (summary|overview)|what you('|’)ll (do|be doing|work on)|what you will (do|be doing)|your (role|mission|impact)|in this role|the opportunity|responsibilities|key responsibilities|what the job involves|overview of the role|summary)\b[:\s-]*/i;

const BOILERPLATE =
  /^(about (us|the company|[A-Z][\w&.\- ]{1,40})\b|who we are|our (story|mission|company)|at [A-Z][\w&.\- ]{1,30},? we|we are (a|an|the)|founded in|headquartered|equal opportunit|disclaimer|benefits|perks|why join|life at)/i;

const JUNK = /^(•\s*)?(apply|location|job (id|type|code)|req(uisition)? ?id|department|employment type|experience|salary|ctc)\s*[:-]/i;

function clean(s: string): string {
  return s
    .replace(/^[•\-*·▪◦]\s*/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function clip(s: string, max: number): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const at = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("; "));
  if (at > max * 0.6) return cut.slice(0, at + 1);
  return cut.replace(/\s+\S*$/, "").replace(/[,;:\-–]$/, "") + "…";
}

/** Returns a readable summary, or null if the description has nothing useful. */
export function jobSnippet(description: string | null | undefined, max = 170): string | null {
  if (!description) return null;
  const lines = description
    .split(/\n+/)
    .map(clean)
    .filter((l) => l.length > 0);
  if (!lines.length) return null;

  const collect = (from: number) => {
    const out: string[] = [];
    for (let i = from; i < lines.length && out.join(" ").length < max + 40; i++) {
      const l = lines[i] as string;
      if (BOILERPLATE.test(l) || JUNK.test(l)) {
        if (out.length) break;
        continue;
      }
      // A short line ending with ":" is a heading: stop if we already have text.
      if (l.length < 60 && /:$/.test(l)) {
        if (out.length) break;
        continue;
      }
      out.push(/[.!?…]$/.test(l) ? l : `${l}.`);
    }
    return out.join(" ").trim();
  };

  // 1. Text right after a role heading ("About the role: …" or a heading line).
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i] as string;
    const m = l.match(ROLE_HEADING);
    if (!m) continue;
    const inline = l.slice(m[0].length).trim();
    const text = inline.length > 40 ? `${inline} ${collect(i + 1)}` : collect(i + 1);
    if (text.length >= 40) return clip(text.trim(), max);
  }

  // 2. First paragraph that isn't boilerplate.
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i] as string;
    if (l.length < 40 || BOILERPLATE.test(l) || JUNK.test(l)) continue;
    return clip(collect(i), max);
  }
  return null;
}

export const EMPLOYMENT_LABEL: Record<string, string> = {
  FULL_TIME: "Full-time",
  PART_TIME: "Part-time",
  CONTRACTOR: "Contract",
  INTERN: "Internship",
};

export const WORKPLACE_LABEL: Record<string, string> = {
  remote: "Remote",
  hybrid: "Hybrid",
  onsite: "On-site",
};
