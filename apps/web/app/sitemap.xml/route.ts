import { sitemapCounts } from "@/lib/queries";
import { siteUrl } from "@/lib/site";

export const dynamic = "force-dynamic"; // no DB access at build time; cached by the CDN below
const JOBS_PER_SITEMAP = 5000;

/** Sitemap index: /sitemaps/static.xml + one chunk per 5,000 open jobs. */
export async function GET() {
  const { jobs } = await sitemapCounts();
  const chunks = Math.max(1, Math.ceil(jobs / JOBS_PER_SITEMAP));
  const site = siteUrl();
  const entries = ["static", ...Array.from({ length: chunks }, (_, i) => `jobs-${i}`)]
    .map((id) => `<sitemap><loc>${site}/sitemaps/${id}.xml</loc></sitemap>`)
    .join("");
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries}</sitemapindex>`, {
    headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" },
  });
}
