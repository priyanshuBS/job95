import { health } from "@/lib/queries";

export const dynamic = "force-dynamic";

/** Public uptime check: only says whether the DB answers and how old the last crawl is. */
export async function GET() {
  try {
    const h = await health();
    const finished = h.lastCrawl?.finishedAt ? new Date(h.lastCrawl.finishedAt) : null;
    const ageHours = finished ? (Date.now() - finished.getTime()) / 3_600_000 : null;
    const ok = ageHours !== null && ageHours < 12;
    return Response.json(
      { ok, db: "up", lastCrawl: finished?.toISOString() ?? null, lastCrawlAgeHours: ageHours === null ? null : Math.round(ageHours * 10) / 10 },
      { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json({ ok: false, db: "down" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
