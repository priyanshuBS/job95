import { experienceLabel, formatSalaryInr, freshnessDate, locationLabel, withUtm } from "@job95/core";
import { jobsBySlugs, listJobs, parseParams } from "@/lib/queries";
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
  // ?slugs=a,b,c → those jobs (the visitor's saved list), in the order given.
  const slugParam = url.searchParams.get("slugs");
  let page: Awaited<ReturnType<typeof listJobs>>;
  try {
    if (slugParam !== null) {
      const order = slugParam.split(",").slice(0, 50);
      const found = await jobsBySlugs(order);
      found.sort((a, b) => order.indexOf(a.slug) - order.indexOf(b.slug));
      page = { jobs: found, nextCursor: null };
    } else {
      page = await listJobs(params, limit);
    }
  } catch {
    return Response.json({ error: "unavailable" }, { status: 503 });
  }
  const { jobs, nextCursor } = page;
  const site = siteUrl();
  return Response.json(
    {
      jobs: jobs.map((j) => ({
        id: j.id,
        slug: j.slug,
        status: j.status,
        title: j.title,
        logoUrl: j.logoUrl?.startsWith("https://") ? j.logoUrl : null,
        snippet: j.snippet,
        skills: j.skills.slice(0, 6),
        display: {
          location: locationLabel(j),
          experience: experienceLabel(j),
          salary: formatSalaryInr(j.salaryMinInr, j.salaryMaxInr),
        },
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
    { headers: { "Cache-Control": slugParam !== null ? "private, no-store" : "public, s-maxage=120, stale-while-revalidate=600" } },
  );
}
