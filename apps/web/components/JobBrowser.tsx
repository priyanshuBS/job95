import Link from "next/link";
import { freshnessDate } from "@job95/core";
import { countJobs, getHomeCounts, getRoleCounts, listJobs, toQuery, type JobListItem, type ListParams } from "@/lib/queries";
import { telegramBotUrl } from "@/lib/site";
import { FilterSidebar, MobileFilters, ResultBar, SearchBar, filterContext } from "./Filters";
import { BellIcon, TelegramIcon } from "./Icons";
import { JobCard } from "./JobCard";

/** Group by freshness (the list order), so the list reads like a live timeline. */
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
    <aside className="relative overflow-hidden rounded-3xl border border-primary/30 bg-surface p-5 shadow-glow sm:p-6">
      <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-primary/25 blur-3xl" aria-hidden />
      <div className="pointer-events-none absolute -bottom-20 left-10 h-40 w-40 rounded-full bg-primary-2/20 blur-3xl" aria-hidden />
      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3.5">
          <span className="btn-primary grid h-11 w-11 shrink-0 place-items-center rounded-2xl">
            <BellIcon className="h-5 w-5" />
          </span>
          <div>
            <p className="font-display text-lg font-bold">Stop refreshing. Get pinged.</p>
            <p className="mt-0.5 text-sm text-muted">Pick role, experience and city once. Matching jobs land in your Telegram minutes after we find them.</p>
          </div>
        </div>
        <a href={telegramBotUrl(start)} target="_blank" rel="noopener" className="btn-primary inline-flex shrink-0 items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold">
          <TelegramIcon /> Set up in 30s
        </a>
      </div>
    </aside>
  );
}

/** Sidebar filters + search + timeline list + cursor pagination. Used by "/" and every landing page. */
export async function JobBrowser({
  params,
  basePath,
  hidden = [],
  telegramStart,
}: {
  params: ListParams;
  basePath: string;
  hidden?: Array<keyof ListParams>;
  telegramStart?: string;
}) {
  const [{ jobs, nextCursor }, total, roleCounts, homeCounts] = await Promise.all([listJobs(params), countJobs(params), getRoleCounts(), getHomeCounts()]);
  const ctx = filterContext(params, basePath, hidden);
  const now = Date.now();

  const items: React.ReactNode[] = [];
  let lastBucket = "";
  jobs.forEach((j, i) => {
    const b = bucketOf(j, now);
    if (b !== lastBucket) {
      lastBucket = b;
      items.push(
        <div key={`h-${b}`} className="flex items-center gap-3 pt-5 first:pt-1">
          <span className={`h-2 w-2 rounded-full ${b === "Last 6 hours" ? "live-dot bg-fresh" : b === "Today" ? "bg-fresh" : "bg-line-strong"}`} aria-hidden />
          <h2 className="whitespace-nowrap font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-muted">{b}</h2>
          <span className="h-px flex-1 bg-line" aria-hidden />
        </div>,
      );
    }
    items.push(<JobCard key={j.id} job={j} headingLevel={3} />);
    if (i === 4 && !params.cursor) items.push(<TelegramNudge key="nudge" start={telegramStart} />);
  });

  return (
    <section aria-label="Jobs" className="grid gap-8 lg:grid-cols-[264px_minmax(0,1fr)]">
      <div className="hidden lg:block">
        <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pb-6 no-scrollbar">
          <FilterSidebar ctx={ctx} counts={{ families: roleCounts, cities: homeCounts.cities }} />
        </div>
      </div>

      <div className="min-w-0 space-y-4">
        <SearchBar params={params} ctx={ctx} />
        <MobileFilters params={params} ctx={ctx} />
        <ResultBar total={total} ctx={ctx} />

        {jobs.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-line-strong bg-surface px-6 py-16 text-center">
            <p className="text-4xl" aria-hidden>
              📡
            </p>
            <p className="mt-3 font-display text-2xl font-bold">Nothing on the radar, yet</p>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted">No open jobs match all of these filters right now. Remove one, or let us ping you the moment a match appears.</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link href={basePath} className="rounded-full border border-line-strong px-5 py-2.5 text-sm font-semibold hover:border-primary">
                Clear filters
              </Link>
              <a href={telegramBotUrl(telegramStart)} target="_blank" rel="noopener" className="btn-primary rounded-full px-5 py-2.5 text-sm font-bold">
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
              <Link href={`${basePath}${toQuery(ctx.visible, { cursor: undefined })}`} className="rounded-full px-4 py-2 text-sm font-semibold text-muted hover:text-fg">
                ← Back to freshest
              </Link>
            ) : (
              <span />
            )}
            {nextCursor && (
              <Link
                href={`${basePath}${toQuery(ctx.visible, { cursor: nextCursor })}`}
                rel="next"
                className="rounded-full border border-line-strong bg-surface px-5 py-2.5 text-sm font-semibold shadow-card transition hover:border-primary"
              >
                Load older jobs →
              </Link>
            )}
          </nav>
        )}
      </div>
    </section>
  );
}
