import Link from "next/link";
import { freshnessDate } from "@job95/core";
import { countJobs, listJobs, toQuery, type JobListItem, type ListParams } from "@/lib/queries";
import { telegramBotUrl } from "@/lib/site";
import { Filters } from "./Filters";
import { BellIcon } from "./Icons";
import { JobCard } from "./JobCard";

/** Group by freshness (the list order), so the page reads like a live timeline. */
function bucketOf(j: JobListItem, now: number): string {
  const h = (now - freshnessDate(j).getTime()) / 3_600_000;
  if (h < 6) return "Last 6 hours";
  if (h < 24) return "Today";
  if (h < 72) return "Last 3 days";
  if (h < 168) return "This week";
  if (h < 720) return "This month";
  return "Older, still open";
}

function TelegramNudge({ start }: { start?: string }) {
  return (
    <aside className="relative overflow-hidden rounded-2xl border border-line bg-board p-5 text-board-ink sm:p-6">
      <div className="grain pointer-events-none absolute inset-0 opacity-30" aria-hidden />
      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-lime text-lime-ink">
            <BellIcon className="h-5 w-5" />
          </span>
          <div>
            <p className="font-display text-lg font-bold">Don&apos;t refresh. Get pinged.</p>
            <p className="mt-0.5 text-sm opacity-75">Jobs matching your role, experience and city, on Telegram minutes after we find them.</p>
          </div>
        </div>
        <a
          href={telegramBotUrl(start)}
          target="_blank"
          rel="noopener"
          className="inline-flex shrink-0 items-center justify-center rounded-full bg-lime px-5 py-2.5 text-sm font-bold text-lime-ink transition hover:opacity-90"
        >
          Set up alerts in 30s
        </a>
      </div>
    </aside>
  );
}

/** Filters + timeline list + cursor pagination. Used by "/" and every landing page. */
export async function JobBrowser({
  params,
  basePath,
  hidden,
  telegramStart,
}: {
  params: ListParams;
  basePath: string;
  hidden?: Array<keyof ListParams>;
  telegramStart?: string;
}) {
  const [{ jobs, nextCursor }, total] = await Promise.all([listJobs(params), countJobs(params)]);
  const visible: ListParams = { ...params };
  for (const k of hidden ?? []) delete visible[k];
  const now = Date.now();

  // Build the list with bucket headers and one Telegram nudge after the 6th job.
  const items: React.ReactNode[] = [];
  let lastBucket = "";
  jobs.forEach((j, i) => {
    const b = bucketOf(j, now);
    if (b !== lastBucket) {
      lastBucket = b;
      items.push(
        <div key={`h-${b}`} className="flex items-center gap-3 pt-4 first:pt-0">
          <h2 className="whitespace-nowrap font-mono text-[11px] font-bold uppercase tracking-widest text-muted">{b}</h2>
          <span className="h-px flex-1 bg-line" aria-hidden />
        </div>,
      );
    }
    items.push(<JobCard key={j.id} job={j} headingLevel={3} />);
    if (i === 5 && !params.cursor) items.push(<TelegramNudge key="nudge" start={telegramStart} />);
  });

  return (
    <section aria-label="Jobs" className="space-y-5">
      <Filters params={params} action={basePath} hidden={hidden} total={total} />

      {jobs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line-strong bg-surface px-6 py-14 text-center">
          <p className="font-display text-2xl font-bold">Nothing here, yet.</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted">
            No open jobs match all of these filters right now. Try removing one, or let us tell you the moment a match appears.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href={basePath} className="rounded-full border border-line-strong px-5 py-2.5 text-sm font-semibold hover:bg-surface-2">
              Clear filters
            </Link>
            <a href={telegramBotUrl(telegramStart)} target="_blank" rel="noopener" className="rounded-full bg-btn px-5 py-2.5 text-sm font-bold text-btn-ink">
              Alert me on Telegram
            </a>
          </div>
        </div>
      ) : (
        <div className="space-y-3">{items}</div>
      )}

      {(params.cursor || nextCursor) && (
        <nav className="flex items-center justify-between gap-3 pt-4" aria-label="Pagination">
          {params.cursor ? (
            <Link href={`${basePath}${toQuery(visible, { cursor: undefined })}`} className="rounded-full px-4 py-2 text-sm font-semibold text-muted hover:text-ink">
              ← Back to newest
            </Link>
          ) : (
            <span />
          )}
          {nextCursor && (
            <Link
              href={`${basePath}${toQuery(visible, { cursor: nextCursor })}`}
              rel="next"
              className="rounded-full border border-line-strong bg-surface px-5 py-2.5 text-sm font-semibold transition hover:border-ink"
            >
              Show older jobs →
            </Link>
          )}
        </nav>
      )}
    </section>
  );
}
