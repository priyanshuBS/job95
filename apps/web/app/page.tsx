import type { Metadata } from "next";
import Link from "next/link";
import { timeAgo } from "@job95/core";
import { BoltIcon, ClockIcon, ShieldIcon } from "@/components/Icons";
import { JobBrowser } from "@/components/JobBrowser";
import { Ticker } from "@/components/Ticker";
import { getCounters, parseParams } from "@/lib/queries";
import { telegramBotUrl } from "@/lib/site";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const p = parseParams(await searchParams);
  return p.cursor || p.q ? { robots: { index: false, follow: true } } : {};
}

function BoardRow({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-6 border-b border-white/10 py-3 last:border-0">
      <span className="text-sm opacity-70">{label}</span>
      <span className={`font-mono text-2xl font-bold tabular-nums ${accent ? "text-lime" : ""}`}>{value}</span>
    </div>
  );
}

export default async function Home({ searchParams }: Props) {
  const params = parseParams(await searchParams);
  const counters = await getCounters();
  const nf = new Intl.NumberFormat("en-IN");
  const lastCrawl = counters.lastCrawl ? timeAgo(new Date(counters.lastCrawl)) : null;
  const filtered = Object.entries(params).some(([k, v]) => k !== "cursor" && v);

  return (
    <>
      {!filtered && !params.cursor && (
        <>
          <section className="relative overflow-hidden border-b border-line">
            <div className="grain pointer-events-none absolute inset-0 opacity-60 [mask-image:linear-gradient(to_bottom,black,transparent)]" aria-hidden />
            <div className="relative mx-auto grid max-w-6xl gap-10 px-4 pb-14 pt-12 md:grid-cols-[1.35fr_1fr] md:items-center md:pt-16">
              <div>
                <p className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-widest text-ink-soft">
                  <span className="live-dot h-2 w-2 rounded-full bg-lime" aria-hidden />
                  Live{lastCrawl ? ` · checked ${lastCrawl}` : ""}
                </p>
                <h1 className="mt-5 font-display text-[44px] font-extrabold leading-[0.95] tracking-tight sm:text-6xl lg:text-7xl">
                  New jobs,
                  <br />
                  before the <span className="marker">rush.</span>
                </h1>
                <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted">
                  We watch the hiring systems of startups, product companies, MNCs and freshly funded teams in India, all day. You see openings within hours,
                  while the applicant pile is still small.
                </p>
                <div className="mt-8 flex flex-wrap gap-3">
                  <a
                    href={telegramBotUrl()}
                    target="_blank"
                    rel="noopener"
                    className="inline-flex items-center gap-2 rounded-full bg-btn px-6 py-3 font-bold text-btn-ink shadow-soft transition hover:opacity-90"
                  >
                    Get alerts on Telegram
                  </a>
                  <Link href="/freshers" className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface px-6 py-3 font-semibold transition hover:border-ink">
                    Fresher jobs →
                  </Link>
                </div>
                <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-soft">
                  <li className="inline-flex items-center gap-2">
                    <ShieldIcon className="h-4 w-4 text-muted" /> Official apply links only
                  </li>
                  <li className="inline-flex items-center gap-2">
                    <BoltIcon className="h-4 w-4 text-muted" /> Never pay to apply
                  </li>
                  <li className="inline-flex items-center gap-2">
                    <ClockIcon className="h-4 w-4 text-muted" /> Checked every 4 hours
                  </li>
                </ul>
              </div>

              <div className="relative rounded-3xl border border-line bg-board p-6 text-board-ink shadow-soft sm:p-7" aria-label="Live numbers">
                <div className="flex items-center justify-between">
                  <p className="font-mono text-[11px] font-bold uppercase tracking-widest opacity-60">Today on Job95</p>
                  <span className="rounded-full bg-lime px-2 py-0.5 font-mono text-[10px] font-bold text-lime-ink">LIVE</span>
                </div>
                <div className="mt-3">
                  <BoardRow label="New jobs found (24h)" value={nf.format(counters.today)} accent />
                  <BoardRow label="Open tech & semi-tech roles" value={nf.format(counters.open)} />
                  <BoardRow label="Companies watched" value={nf.format(counters.companies)} />
                </div>
                <p className="mt-4 hidden text-xs leading-5 opacity-60 sm:block">
                  Freshness is real: “2h ago” means we found it 2 hours ago (or the employer posted it earlier, and then we show that).
                </p>
              </div>
            </div>
          </section>
          <Ticker />
        </>
      )}

      <div className="mx-auto max-w-6xl px-4 pt-10">
        {filtered || params.cursor ? (
          <h1 className="mb-6 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Fresh jobs</h1>
        ) : (
          <div className="mb-6 flex items-end justify-between gap-4">
            <h2 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Latest openings</h2>
            <p className="hidden font-mono text-xs text-muted sm:block">Freshest first, updated every 4 hours</p>
          </div>
        )}
        <JobBrowser params={params} basePath="/" />
      </div>
    </>
  );
}
