import { createHash } from "node:crypto";
import { getHttpDb } from "@job95/db/http";
import { analyticsEvents } from "@job95/db/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TYPES = new Set(["pageview", "apply", "save", "share"]);
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|pagespeed|monitor|uptime|curl|wget|python|node-fetch|axios|go-http|java\//i;

// Best-effort rate limit per instance: 120 events / minute / IP.
const hits = new Map<string, { n: number; reset: number }>();
function limited(ip: string): boolean {
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || h.reset < now) {
    hits.set(ip, { n: 1, reset: now + 60_000 });
    if (hits.size > 10_000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
    return false;
  }
  return ++h.n > 120;
}

function device(ua: string): string {
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(ua)) return "tablet";
  if (/mobi|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(ua)) return "mobile";
  return "desktop";
}

const clip = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : "");

/**
 * Privacy-friendly event beacon. No cookies; IPs are never stored. Visitors are counted with
 * sha256(daily salt + IP + UA), which can't be linked across days. Honours DNT / Global Privacy Control.
 */
export async function POST(req: Request) {
  const noContent = new Response(null, { status: 204 });
  if (req.headers.get("dnt") === "1" || req.headers.get("sec-gpc") === "1") return noContent;
  const ua = req.headers.get("user-agent") ?? "";
  if (!ua || BOT.test(ua)) return noContent;
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "0";
  if (limited(ip)) return new Response(null, { status: 429 });
  if (Number(req.headers.get("content-length") ?? 0) > 2048) return new Response(null, { status: 413 });

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(await req.text());
  } catch {
    return new Response(null, { status: 400 });
  }
  const type = clip(body.t, 20);
  const path = clip(body.p, 200);
  if (!TYPES.has(type) || !path.startsWith("/") || path.startsWith("/admin") || path.startsWith("/api")) return noContent;

  let refHost: string | null = null;
  try {
    const r = clip(body.r, 300);
    if (r) {
      const h = new URL(r).hostname.replace(/^www\./, "");
      const self = new URL(req.url).hostname.replace(/^www\./, "");
      refHost = h && h !== self ? h.slice(0, 100) : null;
    }
  } catch {
    refHost = null;
  }

  const slug = clip(body.s, 120);
  const q = clip(body.q, 100).trim().toLowerCase();
  const day = new Date().toISOString().slice(0, 10);
  const salt = process.env.ANALYTICS_SALT || process.env.ADMIN_TOKEN || "job95";
  const visitor = createHash("sha256").update(`${salt}|${day}|${ip}|${ua}`).digest("hex").slice(0, 20);
  const country = (req.headers.get("x-vercel-ip-country") ?? "").slice(0, 2).toUpperCase() || null;

  try {
    await getHttpDb()
      .insert(analyticsEvents)
      .values({
        type,
        path,
        refHost,
        device: device(ua),
        country,
        visitor,
        jobSlug: /^[a-z0-9-]{3,120}$/.test(slug) ? slug : null,
        meta: q ? { q } : {},
      });
  } catch {
    /* analytics must never break the site */
  }
  return noContent;
}
