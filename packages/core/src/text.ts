/** Text helpers: HTML → plain text, entity decoding, slugs, hashing. */
import { createHash } from "node:crypto";

const NAMED: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—",
  rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", hellip: "…", bull: "•", middot: "·",
  rupee: "₹", copy: "©", reg: "®", trade: "™", euro: "€", pound: "£", times: "×", zwj: "", zwnj: "",
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code: string) => {
    if (code[0] === "#") {
      const n = code[1] === "x" || code[1] === "X" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
    }
    return NAMED[code.toLowerCase()] ?? m;
  });
}

/** Convert (possibly entity-escaped) HTML to readable plain text. */
export function htmlToText(html: string | null | undefined, maxLen = 5000): string {
  if (!html) return "";
  let s = html;
  // Greenhouse returns HTML that is itself entity-escaped (&lt;div&gt;…)
  if (/&lt;\/?[a-z]/i.test(s) && !/<\/?[a-z][^>]*>/i.test(s.slice(0, 500))) s = decodeEntities(s);
  s = s
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<li[^>]*>/gi, "\n• ")
    .replace(/<\/(p|div|h[1-6]|li|ul|ol|tr|section)>/gi, "\n")
    .replace(/<[^>]+>/g, " ");
  s = decodeEntities(s)
    .replace(/[^\S\n]+/g, " ") // all whitespace except newlines (incl. nbsp)
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return s.length > maxLen ? s.slice(0, maxLen).replace(/\s+\S*$/, "") + "…" : s;
}

export function slugify(s: string, maxLen = 60): string {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, maxLen)
    .replace(/-+$/g, "");
}

export function sha256(s: string): string {
  return createHash("sha256").update(s).digest("hex");
}

/** Short, stable, URL-safe id derived from input. */
export function shortHash(s: string, len = 7): string {
  return BigInt("0x" + sha256(s).slice(0, 16)).toString(36).slice(0, len);
}

/** Lowercase, strip punctuation / req ids, expand common abbreviations. */
export function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/\([^)]*\b(req|id|job)\b[^)]*\)/g, " ")
    // drop abbreviation dots ("sr." → "sr") but keep "node.js" / ".net"
    .replace(/([a-z])\.(?=\s|$|,)/g, "$1")
    .replace(/\bsr\b/g, "senior")
    .replace(/\bjr\b/g, "junior")
    .replace(/\bmgr\b/g, "manager")
    .replace(/\beng\b/g, "engineer")
    .replace(/[^a-z0-9+#.]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
