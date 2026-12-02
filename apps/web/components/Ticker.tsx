import Link from "next/link";
import { freshnessDate, timeAgo } from "@job95/core";
import { tickerJobs } from "@/lib/queries";

/** Scrolling strip of the newest jobs, like a departures board. Pauses on hover; static with reduced motion. */
export async function Ticker() {
  const items = await tickerJobs(14);
  if (items.length < 4) return null;
  const now = new Date();
  const row = (dup: boolean) =>
    items.map((j) => (
      <Link
        key={`${dup ? "b" : "a"}-${j.slug}`}
        href={`/jobs/${j.slug}`}
        tabIndex={dup ? -1 : undefined}
        aria-hidden={dup || undefined}
        className="inline-flex items-center gap-2 whitespace-nowrap px-5 text-sm transition hover:text-lime"
      >
        <span className="font-mono text-[11px] font-bold text-lime">{timeAgo(freshnessDate(j), now)}</span>
        <span className="font-semibold">{j.title}</span>
        <span className="opacity-60">{j.companyName}</span>
        <span className="pl-3 opacity-30" aria-hidden>
          ✦
        </span>
      </Link>
    ));
  return (
    <div className="ticker relative overflow-hidden border-y border-line bg-board py-3 text-board-ink">
      <div className="ticker-track flex">
        {row(false)}
        {row(true)}
      </div>
      <div className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-board to-transparent" aria-hidden />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-board to-transparent" aria-hidden />
    </div>
  );
}
