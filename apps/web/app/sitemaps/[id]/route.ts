import { getHomeCounts, sitemapCompanies, sitemapJobs } from "@/lib/queries";
import { FEATURES, siteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";
const PER = 5000;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const url = (loc: string, lastmod?: Date | string | null, freq = "daily") =>
  `<url><loc>${esc(loc)}</loc>${lastmod ? `<lastmod>${new Date(lastmod).toISOString()}</lastmod>` : ""}<changefreq>${freq}</changefreq></url>`;

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = (await params).id.replace(/\.xml$/, "");
  const site = siteUrl();
  let body = "";
  if (id === "static") {
    // Only cities that currently have jobs, so search engines never index an empty page.
    const { cities } = await getHomeCounts();
    const pages = ["/", "/freshers", "/early-career", "/remote", ...(FEATURES.funded ? ["/funded"] : []), "/about", "/privacy", "/terms", ...cities.filter((c) => c.n >= 5).map((c) => `/city/${c.city}`)];
    body = pages.map((p) => url(`${site}${p}`, null, p === "/" ? "hourly" : "daily")).join("");
    body += (await sitemapCompanies()).map((c) => url(`${site}/companies/${c.slug}`, c.updatedAt)).join("");
  } else {
    const m = id.match(/^jobs-(\d+)$/);
    if (!m) return new Response("not found", { status: 404 });
    const rows = await sitemapJobs(Number(m[1]) * PER, PER);
    body = rows.map((r) => url(`${site}/jobs/${r.slug}`, r.updatedAt, "weekly")).join("");
  }
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${body}</urlset>`, {
    headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" },
  });
}
