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
    if (text.length >= 40) return clip(tidyBullets(text.trim()), max);
  }

  // 2. First paragraph that isn't boilerplate.
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i] as string;
    if (l.length < 40 || BOILERPLATE.test(l) || JUNK.test(l)) continue;
    return clip(tidyBullets(collect(i)), max);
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

const REQ_HEADING =
  /^(requirements?|required( qualifications| experience)?|qualifications?|minimum qualifications|basic qualifications|preferred qualifications|must[\s-]have|skills( required| needed)?|required skills|what (we('|’)re|we are) looking for|what you('|’)ll need|what you need|who you are|you (should|will|must) have|you have|about you|your profile|ideal candidate|eligibility|skills (&|and) experience|desired (skills|profile))\b/i;
const ANY_HEADING = /^[A-Z][^.!?]{2,60}:?$/;

/**
 * Up to `n` short "you should have" points from a description (requirements / qualifications list),
 * for Telegram posts. Empty when the description has no recognisable list.
 */
export function jobRequirements(description: string | null | undefined, n = 3, max = 120): string[] {
  if (!description) return [];
  const lines = description
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  for (let i = 0; i < lines.length; i++) {
    if (!REQ_HEADING.test(clean(lines[i] as string))) continue;
    const out: string[] = [];
    for (let k = i + 1; k < lines.length && out.length < n; k++) {
      const raw = lines[k] as string;
      const l = clean(raw);
      const bullet = /^[•\-*·▪◦]/.test(raw);
      // Next section heading ends the list.
      if (!bullet && l.length < 60 && (ANY_HEADING.test(l) || /:$/.test(l)) && out.length) break;
      if (l.length < 18 || (l.length < 60 && REQ_HEADING.test(l)) || BOILERPLATE.test(l) || JUNK.test(l) || /:$/.test(l)) continue;
      out.push(clip(l.replace(/[.;]$/, ""), max));
    }
    if (out.length) return out;
  }
  return [];
}

/** "- Lead discovery. - Design POCs" → "Lead discovery. Design POCs" (inline bullets read badly in a summary). */
function tidyBullets(s: string): string {
  return s.replace(/^[-•*·]\s+/, "").replace(/([.!?:])\s+[-•*·]\s+/g, "$1 ");
}
