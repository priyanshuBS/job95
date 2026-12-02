import { health } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const h = await health();
    const finished = h.lastCrawl?.finishedAt ? new Date(h.lastCrawl.finishedAt) : null;
    const ageHours = finished ? (Date.now() - finished.getTime()) / 3_600_000 : null;
    const ok = ageHours !== null && ageHours < 12;
    return Response.json(
      { ok, db: { ok: true, ms: h.dbMs }, lastCrawl: finished?.toISOString() ?? null, lastCrawlAgeHours: ageHours && Math.round(ageHours * 10) / 10, stats: h.lastCrawl?.stats ?? null },
      { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    return Response.json({ ok: false, db: { ok: false, error: (err as Error).message } }, { status: 503 });
  }
}
