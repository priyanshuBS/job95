/**
 * Jobs closed more than 30 days ago return HTTP 410 Gone (so search engines drop them).
 * Closed jobs younger than that still render, with a "This job is closed" banner.
 */
import { neon } from "@neondatabase/serverless";
import { NextResponse, type NextRequest } from "next/server";

const GONE_AFTER_DAYS = 30;

export async function proxy(req: NextRequest) {
  const slug = req.nextUrl.pathname.split("/")[2];
  const url = process.env.DATABASE_URL;
  // Job slugs are lowercase words + a short id; anything else never touches the database.
  if (!slug || !url || !/^[a-z0-9-]{3,120}$/.test(slug)) return NextResponse.next();
  try {
    const sql = neon(url);
    const rows = (await sql`select 1 from jobs where slug = ${slug} and status = 'closed' and closed_at < now() - make_interval(days => ${GONE_AFTER_DAYS}) limit 1`) as unknown[];
    if (rows.length) {
      return new NextResponse(
        `<!doctype html><meta charset="utf-8"><title>Job closed</title><meta name="robots" content="noindex"><body style="font-family:system-ui;padding:40px;max-width:600px;margin:auto"><h1>This job is closed</h1><p>It was removed from the employer's careers page more than ${GONE_AFTER_DAYS} days ago.</p><p><a href="/">Browse fresh jobs on Job95 →</a></p></body>`,
        { status: 410, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, s-maxage=86400" } },
      );
    }
  } catch {
    // On DB trouble, fall through and let the page render normally.
  }
  return NextResponse.next();
}

export const config = { matcher: ["/jobs/:slug"] };
