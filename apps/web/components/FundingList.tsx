import Link from "next/link";
import { timeAgo } from "@job95/core";
import type { FundingNewsItem } from "@/lib/queries";
import { safeExternalUrl } from "@/lib/site";
import { ArrowUpRight } from "./Icons";
import { CompanyLogo } from "./JobCard";

const usd = (v: number) => (v >= 1e9 ? `$${(v / 1e9).toFixed(1)}B` : v >= 1e6 ? `$${(v / 1e6).toFixed(v >= 1e7 ? 0 : 1)}M` : `$${Math.round(v / 1e3)}K`);

/** Grid of recent funding rounds. Links to open jobs when we track the company, else to the news story. */
export function FundingList({ items, row = false }: { items: FundingNewsItem[]; /** Swipeable row on phones (home page). */ row?: boolean }) {
  return (
    <ul className={row ? "stagger no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3" : "stagger grid gap-3 sm:grid-cols-2 lg:grid-cols-3"}>
      {items.map((f) => {
        const hasJobs = f.openJobs > 0 && f.companySlug;
        const news = f.source ? safeExternalUrl(f.source, "") : "";
        return (
          <li key={f.id} className={`${row ? "w-[84%] shrink-0 snap-start sm:w-auto" : ""} flex flex-col rounded-[20px] border border-line bg-surface p-4 shadow-card transition hover:-translate-y-0.5 hover:shadow-lift`}>
            <div className="flex items-center gap-3">
              <CompanyLogo name={f.company} logoUrl={f.logoUrl} size={40} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{f.company}</p>
                <p className="text-[13px] text-muted">{f.announcedAt ? `Announced ${timeAgo(f.announcedAt)}` : "Recently"}</p>
              </div>
              {f.amountUsd ? <span className="shrink-0 rounded-md bg-fresh-soft px-2 py-1 text-sm font-bold tabular-nums text-fresh-text">{usd(f.amountUsd)}</span> : null}
            </div>
            <p className="mt-3 text-sm text-fg-soft">
              <span className="font-semibold">{f.round ?? "Funding round"}</span>
              {f.investors.length > 0 && <span className="text-muted"> · led by {f.investors.slice(0, 2).join(", ")}</span>}
            </p>
            <div className="mt-auto flex items-center justify-between gap-2 pt-4 text-sm">
              {hasJobs ? (
                <Link href={`/companies/${f.companySlug}`} className="font-semibold text-primary-text hover:underline">
                  View {f.openJobs} open {f.openJobs === 1 ? "job" : "jobs"} →
                </Link>
              ) : (
                <span className="text-muted">Jobs coming soon</span>
              )}
              {news && (
                <a href={news} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 text-muted hover:text-fg">
                  News <ArrowUpRight />
                </a>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
