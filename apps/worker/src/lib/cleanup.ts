/**
 * Housekeeping that keeps the database inside Neon's free 0.5 GB as the company list grows.
 * Runs after every crawl; each statement is cheap and idempotent.
 */
import type { NodeDb } from "@job95/db/node";
import { sql } from "drizzle-orm";

/** Closed jobs stay reachable (with a "no longer accepting applications" note) for this long, then go. */
export const CLOSED_RETENTION_DAYS = 60;
export const ANALYTICS_RETENTION_DAYS = 90;

export async function cleanup(db: NodeDb): Promise<Record<string, number>> {
  const count = (r: unknown) => Number((r as { count?: number }).count ?? (r as unknown[]).length ?? 0);
  const closed = await db.execute(
    sql`delete from jobs where status = 'closed' and closed_at < now() - make_interval(days => ${CLOSED_RETENTION_DAYS})`,
  );
  // Non-duplicate rejects are kept only so the crawler doesn't re-process them; drop their text.
  const rejected = await db.execute(
    sql`update jobs set description_text = null where status = 'rejected' and coalesce(reject_reason, '') <> 'duplicate' and description_text is not null`,
  );
  const analytics = await db.execute(
    sql`delete from analytics_events where ts < now() - make_interval(days => ${ANALYTICS_RETENTION_DAYS})`,
  );
  const runs = await db.execute(sql`delete from crawl_runs where started_at < now() - interval '30 days'`);
  return { purged_closed: count(closed), trimmed_rejected: count(rejected), purged_analytics: count(analytics), purged_runs: count(runs) };
}
