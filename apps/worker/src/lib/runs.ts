import { crawlRuns, type CrawlError, type CrawlStats } from "@job95/db/schema";
import { eq } from "drizzle-orm";
import type { NodeDb } from "@job95/db/node";

export type RunKind = "jobs" | "discover" | "notify";

/** Tracks a crawl_runs row: stats counters + error list, flushed on finish. */
export class Run {
  stats: CrawlStats = {};
  errors: CrawlError[] = [];
  private constructor(
    private db: NodeDb,
    public id: number,
    public kind: RunKind,
  ) {}

  static async start(db: NodeDb, kind: RunKind): Promise<Run> {
    const [row] = await db.insert(crawlRuns).values({ kind }).returning({ id: crawlRuns.id });
    if (!row) throw new Error("could not create crawl_runs row");
    return new Run(db, row.id, kind);
  }

  inc(key: string, by = 1) {
    this.stats[key] = (Number(this.stats[key]) || 0) + by;
  }

  error(scope: string, err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    this.errors.push({ scope, message: message.slice(0, 500) });
    this.inc("errors");
  }

  async finish() {
    await this.db
      .update(crawlRuns)
      .set({ finishedAt: new Date(), stats: this.stats, errors: this.errors.slice(0, 200) })
      .where(eq(crawlRuns.id, this.id));
  }
}
