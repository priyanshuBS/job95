import Link from "next/link";
import { freshnessDate } from "@job95/core";
import { countJobs, getHomeCounts, getRoleCounts, listJobs, toQuery, type JobListItem, type ListParams } from "@/lib/queries";
import { telegramBotUrl } from "@/lib/site";
import { spreadByKey } from "@/lib/spread";
import { FilterSidebar, MobileFilters, ResultBar, SearchBar, filterContext } from "./Filters";
import { BellIcon, TelegramIcon } from "./Icons";
import { JobCard } from "./JobCard";

/** One employer posting 20 roles at once shouldn't fill the list. */
const PER_COMPANY = 3;

/** Group by freshness (the list order), so the list reads like a live timeline. */
function bucketOf(j: JobListItem, now: number): string {
  const h = (now - freshnessDate(j).getTime()) / 3_600_000;
  if (h < 6) return "Last 6 hours";
  if (h < 24) return "Today";
  if (h < 72) return "Last 3 days";
  if (h < 168) return "This week";
  if (h < 720) return "This month";
  return "Earlier";
}

function TelegramNudge({ start }: { start?: string }) {
  return (
    <aside className="rounded-[22px] border border-line bg-primary-soft p-5 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3.5">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-text">
            <BellIcon className="h-5 w-5" />
          </span>
          <div>
            <p className="text-lg font-bold">Get jobs like these on Telegram</p>
            <p className="mt-0.5 text-sm text-hero-muted">Choose your role, experience and city once. We send matching jobs as soon as we find them.</p>
          </div>
        </div>
        <a href={telegramBotUrl(start)} target="_blank" rel="noopener noreferrer" className="btn-primary inline-flex shrink-0 items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold">
          <TelegramIcon /> Set up alerts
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
  searchShortcut = true,
}: {
  params: ListParams;
  basePath: string;
  hidden?: Array<keyof ListParams>;
  telegramStart?: string;
  /** Let "/" focus this list's search box (off when the page has its own main search). */
  searchShortcut?: boolean;
}) {
  const [{ jobs, nextCursor }, total, roleCounts, homeCounts] = await Promise.all([listJobs(params, params.q ? 20 : 30), countJobs(params), getRoleCounts(), getHomeCounts()]);
  const ctx = filterContext(params, basePath, hidden);
  const now = Date.now();

  // Within each time group, don't let one company post 3+ cards in a row.
  const groups = new Map<string, JobListItem[]>();
  for (const j of jobs) {
    const b = bucketOf(j, now);
    groups.set(b, [...(groups.get(b) ?? []), j]);
  }
  const spread = [...groups.values()].flatMap((g) => spreadByKey(g, (j) => j.companySlug));
  // At most PER_COMPANY cards per company on a page (unless searching); the rest sit behind "+N more at X".
  const capped = !params.q;
  const perCompany = new Map<string, number>();
  for (const j of spread) perCompany.set(j.companySlug, (perCompany.get(j.companySlug) ?? 0) + 1);
  const shown = new Map<string, number>();
  const ordered = capped
    ? spread.filter((j) => {
        const n = (shown.get(j.companySlug) ?? 0) + 1;
        shown.set(j.companySlug, n);
        return n <= PER_COMPANY;
      })
    : spread;

  const items: React.ReactNode[] = [];
  let lastBucket = "";
  ordered.forEach((j, i) => {
    const b = bucketOf(j, now);
    if (b !== lastBucket) {
      lastBucket = b;
      items.push(
        <div key={`h-${b}`} className="flex items-center gap-3 pt-5 first:pt-1">
          <span className={`h-2 w-2 rounded-full ${b === "Last 6 hours" || b === "Today" ? "bg-fresh" : "bg-line-strong"}`} aria-hidden />
          <h2 className="whitespace-nowrap text-sm font-bold text-fg-soft">{b}</h2>
          <span className="h-px flex-1 bg-line" aria-hidden />
        </div>,
      );
    }
    items.push(<JobCard key={j.id} job={j} headingLevel={3} />);
    const total = perCompany.get(j.companySlug) ?? 0;
    const isLastShown = capped && total > PER_COMPANY && ordered.filter((x) => x.companySlug === j.companySlug).at(-1)?.id === j.id;
    if (isLastShown) {
      items.push(
        <Link
          key={`more-${j.companySlug}`}
          href={`/companies/${j.companySlug}`}
          className="ml-1 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-primary-text transition hover:bg-primary-soft"
        >
          +{total - PER_COMPANY} more at {j.companyName} →
        </Link>,
      );
    }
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
        <SearchBar params={params} ctx={ctx} shortcut={searchShortcut} />
        <MobileFilters params={params} ctx={ctx} />
        <ResultBar total={total} ctx={ctx} />

        {jobs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line-strong bg-surface px-6 py-16 text-center">
            <p className="text-2xl font-bold">No matching jobs right now</p>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted">No open jobs match all of these filters right now. Remove one, or let us ping you the moment a match appears.</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link href={basePath} className="rounded-full border border-line-strong px-5 py-2.5 text-sm font-semibold hover:border-accent">
                Clear filters
              </Link>
              <a href={telegramBotUrl(telegramStart)} target="_blank" rel="noopener noreferrer" className="btn-primary rounded-full px-5 py-2.5 text-sm font-bold">
                Alert me on Telegram
              </a>
            </div>
          </div>
        ) : (
          <div className="stagger space-y-3">{items}</div>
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
                className="rounded-full border border-line-strong bg-surface px-5 py-2.5 text-sm font-semibold shadow-card transition hover:border-accent"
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
