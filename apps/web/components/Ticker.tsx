import Link from "next/link";
import { freshnessDate, timeAgo } from "@job95/core";
import { tickerJobs } from "@/lib/queries";

/** Scrolling strip of the newest jobs. Pauses on hover; static with reduced motion. */
export async function Ticker() {
  const items = await tickerJobs(16);
  if (items.length < 4) return null;
  const now = new Date();
  const row = (dup: boolean) =>
    items.map((j) => (
      <Link
        key={`${dup ? "b" : "a"}-${j.slug}`}
        href={`/jobs/${j.slug}`}
        tabIndex={dup ? -1 : undefined}
        aria-hidden={dup || undefined}
        className="inline-flex items-center gap-2.5 whitespace-nowrap px-6 text-sm transition hover:text-primary-text"
      >
        <span className="rounded-full bg-fresh-soft px-2 py-0.5 font-mono text-[10.5px] font-bold text-fresh-text">{timeAgo(freshnessDate(j), now)}</span>
        <span className="font-semibold">{j.title}</span>
        <span className="text-muted">at {j.companyName}</span>
      </Link>
    ));
  return (
    <div className="ticker glass relative overflow-hidden border-y border-line py-3.5" aria-label="Newest jobs">
      <div className="ticker-track flex">
        {row(false)}
        {row(true)}
      </div>
      <div className="pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-bg to-transparent" aria-hidden />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-24 bg-gradient-to-l from-bg to-transparent" aria-hidden />
    </div>
  );
}
