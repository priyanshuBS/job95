import type { Metadata } from "next";
import Link from "next/link";
import { ROLE_FAMILY_LABELS, timeAgo, type RoleFamily } from "@job95/core";
import { cityLabel } from "@/components/Filters";
import {
  ArrowRight,
  BrainIcon,
  ChartIcon,
  CloudIcon,
  CodeIcon,
  CompassIcon,
  LayoutIcon,
  PenIcon,
  PhoneIcon,
  SearchIcon,
  ServerIcon,
  ShieldIcon,
  TelegramIcon,
  TestIcon,
} from "@/components/Icons";
import { JobBrowser } from "@/components/JobBrowser";
import { Radar } from "@/components/Radar";
import { Ticker } from "@/components/Ticker";
import { getCounters, getHomeCounts, getRoleCounts, parseParams } from "@/lib/queries";
import { telegramBotUrl } from "@/lib/site";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const p = parseParams(await searchParams);
  return p.cursor || p.q ? { robots: { index: false, follow: true } } : {};
}

const ROLE_TILES: Array<{ fam: RoleFamily; icon: React.ReactNode; hue: string }> = [
  { fam: "swe", icon: <CodeIcon className="h-5 w-5" />, hue: "from-violet-500/25 to-indigo-500/10" },
  { fam: "backend", icon: <ServerIcon className="h-5 w-5" />, hue: "from-sky-500/25 to-cyan-500/10" },
  { fam: "frontend", icon: <LayoutIcon className="h-5 w-5" />, hue: "from-fuchsia-500/25 to-pink-500/10" },
  { fam: "data", icon: <ChartIcon className="h-5 w-5" />, hue: "from-emerald-500/25 to-teal-500/10" },
  { fam: "ml", icon: <BrainIcon className="h-5 w-5" />, hue: "from-amber-500/25 to-orange-500/10" },
  { fam: "devops", icon: <CloudIcon className="h-5 w-5" />, hue: "from-cyan-500/25 to-blue-500/10" },
  { fam: "product", icon: <CompassIcon className="h-5 w-5" />, hue: "from-rose-500/25 to-red-500/10" },
  { fam: "design", icon: <PenIcon className="h-5 w-5" />, hue: "from-purple-500/25 to-violet-500/10" },
  { fam: "mobile", icon: <PhoneIcon className="h-5 w-5" />, hue: "from-lime-500/25 to-green-500/10" },
  { fam: "qa", icon: <TestIcon className="h-5 w-5" />, hue: "from-yellow-500/25 to-amber-500/10" },
  { fam: "security", icon: <ShieldIcon className="h-5 w-5" />, hue: "from-red-500/25 to-rose-500/10" },
  { fam: "analyst", icon: <SearchIcon className="h-5 w-5" />, hue: "from-teal-500/25 to-emerald-500/10" },
];

const SUGGESTIONS: Array<[string, string]> = [
  ["SDE 1", "/?q=SDE%201"],
  ["Fresher · Bengaluru", "/?exp=fresher&city=bengaluru"],
  ["Remote frontend", "/?fam=frontend&remote=1"],
  ["Data analyst", "/?fam=analyst"],
  ["Golang", "/?q=golang"],
  ["Funded startups", "/funded"],
];

function Stat({ value, label, accent }: { value: string; label: string; accent?: boolean }) {
  return (
    <div className="rounded-2xl border border-line bg-surface/70 px-5 py-4 shadow-card">
      <p className={`font-display text-3xl font-bold tabular-nums tracking-tight ${accent ? "text-gradient" : ""}`}>{value}</p>
      <p className="mt-1 text-xs text-muted">{label}</p>
    </div>
  );
}

export default async function Home({ searchParams }: Props) {
  const params = parseParams(await searchParams);
  const filtered = Object.entries(params).some(([k, v]) => k !== "cursor" && v);
  const showHero = !filtered && !params.cursor;
  const nf = new Intl.NumberFormat("en-IN");

  if (!showHero) {
    return (
      <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6">
        <h1 className="mb-6 font-display text-3xl font-bold tracking-tight sm:text-4xl">
          Fresh <span className="text-gradient">jobs</span>
        </h1>
        <JobBrowser params={params} basePath="/" />
      </div>
    );
  }

  const [counters, roles, home] = await Promise.all([getCounters(), getRoleCounts(), getHomeCounts()]);
  const lastCrawl = counters.lastCrawl ? timeAgo(new Date(counters.lastCrawl)) : null;

  return (
    <>
      {/* ---------------------------------------------------------- hero */}
      <section className="relative overflow-hidden">
        <div className="grid-lines pointer-events-none absolute inset-0" aria-hidden />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 pb-14 pt-12 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:pt-20">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface/80 px-3.5 py-1.5 text-xs font-semibold text-fg-soft shadow-card">
              <span className="live-dot h-2 w-2 rounded-full bg-fresh" aria-hidden />
              <span>
                <span className="font-bold text-fg">{nf.format(counters.today)} new jobs</span> in the last 24h
                {lastCrawl ? <span className="text-muted"> · radar swept {lastCrawl}</span> : null}
              </span>
            </p>
            <h1 className="mt-6 font-display text-[42px] font-extrabold leading-[1.02] tracking-[-0.03em] sm:text-6xl lg:text-[76px]">
              New jobs,
              <br />
              before the <span className="text-gradient">rush.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted">
              Job95 is a live radar over the hiring systems of {nf.format(counters.companies)}+ startups, product companies and MNCs in India. See openings within hours,
              apply while the pile is still small.
            </p>

            <form action="/" method="get" role="search" className="mt-8 max-w-xl">
              <div className="flex gap-2 rounded-2xl border border-line-strong bg-surface p-1.5 shadow-glow focus-within:border-primary">
                <label className="relative min-w-0 flex-1">
                  <span className="sr-only">Search jobs</span>
                  <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
                  <input
                    type="search"
                    name="q"
                    placeholder="Role, company or skill"
                    className="h-12 w-full rounded-xl border-0 bg-transparent pl-11 pr-3 text-base outline-none placeholder:text-muted focus-visible:outline-none"
                  />
                </label>
                <button type="submit" className="btn-primary h-12 rounded-xl px-6 font-bold">
                  Find jobs
                </button>
              </div>
            </form>
            <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-muted">Try:</span>
              {SUGGESTIONS.map(([label, href]) => (
                <Link key={href} href={href} className="rounded-full border border-line bg-surface/70 px-3 py-1 text-fg-soft transition hover:border-primary hover:text-primary-text">
                  {label}
                </Link>
              ))}
            </div>
          </div>

          <div className="hidden lg:block">
            <Radar />
          </div>
        </div>

        <div className="relative mx-auto grid max-w-7xl grid-cols-2 gap-3 px-4 pb-12 sm:px-6 md:grid-cols-4">
          <Stat value={nf.format(counters.today)} label="new jobs in 24 hours" accent />
          <Stat value={nf.format(counters.open)} label="open tech & semi-tech roles" />
          <Stat value={nf.format(home.freshers)} label="fresher-friendly roles" />
          <Stat value={nf.format(counters.companies)} label="companies on the radar" />
        </div>
      </section>

      <Ticker />

      {/* ------------------------------------------------- explore by role */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6" aria-labelledby="roles-h">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-primary-text">Explore</p>
            <h2 id="roles-h" className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">
              Pick your lane
            </h2>
          </div>
          <Link href="/freshers" className="hidden items-center gap-1.5 text-sm font-semibold text-primary-text hover:underline sm:inline-flex">
            New to tech? Fresher jobs <ArrowRight />
          </Link>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {ROLE_TILES.filter((t) => roles[t.fam]?.n).map((t, i) => {
            const c = roles[t.fam] as { n: number; fresh: number };
            return (
              <Link
                key={t.fam}
                href={`/?fam=${t.fam}`}
                className={`group relative overflow-hidden rounded-2xl border border-line bg-surface p-4 shadow-card transition hover:-translate-y-0.5 hover:border-primary/40 ${i >= 6 ? "hidden sm:block" : ""}`}
              >
                <div className={`pointer-events-none absolute inset-0 bg-gradient-to-br opacity-60 transition group-hover:opacity-100 ${t.hue}`} aria-hidden />
                <div className="relative">
                  <span className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-surface text-fg">{t.icon}</span>
                  <p className="mt-4 text-sm font-semibold leading-tight">{ROLE_FAMILY_LABELS[t.fam]}</p>
                  <p className="mt-1 font-mono text-xs text-muted">
                    {nf.format(c.n)} open
                    {c.fresh > 0 && <span className="text-fresh-text"> · {c.fresh} new</span>}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-sm text-muted">Hot cities:</span>
          {home.cities.slice(0, 8).map((c) => (
            <Link
              key={c.city}
              href={`/city/${c.city}`}
              className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-1.5 text-sm font-medium transition hover:border-primary hover:text-primary-text"
            >
              {cityLabel(c.city)} <span className="font-mono text-[11px] text-muted">{nf.format(c.n)}</span>
            </Link>
          ))}
          <Link href="/remote" className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-1.5 text-sm font-medium transition hover:border-primary hover:text-primary-text">
            🌍 Remote <span className="font-mono text-[11px] text-muted">{nf.format(home.remote)}</span>
          </Link>
        </div>
      </section>

      {/* -------------------------------------------------------- the list */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6" aria-labelledby="latest-h">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-primary-text">Live feed</p>
            <h2 id="latest-h" className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">
              Fresh drops
            </h2>
          </div>
          <a href={telegramBotUrl()} target="_blank" rel="noopener" className="inline-flex items-center gap-2 text-sm font-semibold text-primary-text hover:underline">
            <TelegramIcon /> Get these on Telegram
          </a>
        </div>
        <JobBrowser params={params} basePath="/" />
      </section>
    </>
  );
}
