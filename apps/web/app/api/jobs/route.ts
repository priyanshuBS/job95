import { freshnessDate, withUtm } from "@job95/core";
import { listJobs, parseParams } from "@/lib/queries";
import { safeExternalUrl, siteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

// Light, best-effort rate limit (per server instance): 60 requests / minute / IP.
const hits = new Map<string, { n: number; reset: number }>();
function limited(ip: string): boolean {
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || h.reset < now) {
    hits.set(ip, { n: 1, reset: now + 60_000 });
    if (hits.size > 5000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
    return false;
  }
  h.n++;
  return h.n > 60;
}

/** Public JSON list. Same query params as the website (q, cat, fam, exp, city, remote, type, yc, funded, posted, cursor). */
export async function GET(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (limited(ip)) return Response.json({ error: "rate_limited" }, { status: 429, headers: { "Retry-After": "60" } });

  const url = new URL(req.url);
  const params = parseParams(Object.fromEntries(url.searchParams));
  const limit = Math.min(50, Math.max(1, Number(url.searchParams.get("limit")) || 20));
  let page: Awaited<ReturnType<typeof listJobs>>;
  try {
    page = await listJobs(params, limit);
  } catch {
    return Response.json({ error: "unavailable" }, { status: 503 });
  }
  const { jobs, nextCursor } = page;
  const site = siteUrl();
  return Response.json(
    {
      jobs: jobs.map((j) => ({
        id: j.id,
        title: j.title,
        company: { name: j.companyName, slug: j.companySlug, type: j.companyType, isYc: j.isYc, isFunded: j.isHot },
        cities: j.cityNormalized,
        remote: j.isRemote,
        experience: { band: j.experienceBand, min: j.experienceMin, max: j.experienceMax, fresherFriendly: j.isFresherFriendly },
        role: { category: j.roleCategory, family: j.roleFamily },
        salaryInr: j.salaryMinInr ? { min: j.salaryMinInr, max: j.salaryMaxInr } : null,
        postedAt: freshnessDate(j).toISOString(),
        url: `${site}/jobs/${j.slug}`,
        applyUrl: safeExternalUrl(withUtm(j.applyUrl), `${site}/jobs/${j.slug}`),
      })),
      nextCursor,
    },
    { headers: { "Cache-Control": "public, s-maxage=120, stale-while-revalidate=600" } },
  );
}
