import Link from "next/link";
import { listJobs, toQuery, type ListParams } from "@/lib/queries";
import { telegramBotUrl } from "@/lib/site";
import { Filters } from "./Filters";
import { JobCard } from "./JobCard";

/** Filters + job list + cursor pagination. Used by "/" and every SEO landing page. */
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
  const { jobs, nextCursor } = await listJobs(params);
  // Fixed params are part of the path (e.g. /freshers), so don't repeat them in links.
  const visible: ListParams = { ...params };
  for (const k of hidden ?? []) delete visible[k];

  return (
    <section aria-label="Jobs" className="mt-6 space-y-4">
      <Filters params={params} action={basePath} hidden={hidden} />
      {jobs.length === 0 ? (
        <div className="card rounded-xl p-10 text-center">
          <p className="font-semibold">No jobs match these filters right now.</p>
          <p className="muted mt-1 text-sm">New jobs arrive every few hours. Get them on Telegram the moment they are found.</p>
          <a
            href={telegramBotUrl(telegramStart)}
            className="mt-4 inline-block rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white"
            target="_blank"
            rel="noopener"
          >
            Get alerts on Telegram
          </a>
        </div>
      ) : (
        <div className="space-y-3">
          {jobs.map((j) => (
            <JobCard key={j.id} job={j} />
          ))}
        </div>
      )}
      <nav className="flex items-center justify-between pt-2" aria-label="Pagination">
        {params.cursor ? (
          <Link href={`${basePath}${toQuery(visible, { cursor: undefined })}`} className="text-sm muted hover:underline">
            ← Newest
          </Link>
        ) : (
          <span />
        )}
        {nextCursor && (
          <Link href={`${basePath}${toQuery(visible, { cursor: nextCursor })}`} className="card rounded-lg px-4 py-2 text-sm font-medium hover:shadow" rel="next">
            Older jobs →
          </Link>
        )}
      </nav>
    </section>
  );
}
