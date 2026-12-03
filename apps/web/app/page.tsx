import type { Metadata } from "next";
import Link from "next/link";
import { ROLE_FAMILY_LABELS, type RoleFamily } from "@job95/core";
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
  TestIcon,
} from "@/components/Icons";
import { JobBrowser } from "@/components/JobBrowser";
import { SearchBox } from "@/components/SearchBox";
import { FundingList } from "@/components/FundingList";
import { fundingNews, getCounters, getHomeCounts, getRoleCounts, parseParams } from "@/lib/queries";
import { FEATURES } from "@/lib/site";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const p = parseParams(await searchParams);
  return p.cursor || p.q ? { robots: { index: false, follow: true } } : {};
}

const ROLE_TILES: Array<{ fam: RoleFamily; icon: React.ReactNode }> = [
  { fam: "swe", icon: <CodeIcon className="h-5 w-5" /> },
  { fam: "backend", icon: <ServerIcon className="h-5 w-5" /> },
  { fam: "frontend", icon: <LayoutIcon className="h-5 w-5" /> },
  { fam: "data", icon: <ChartIcon className="h-5 w-5" /> },
  { fam: "ml", icon: <BrainIcon className="h-5 w-5" /> },
  { fam: "devops", icon: <CloudIcon className="h-5 w-5" /> },
  { fam: "product", icon: <CompassIcon className="h-5 w-5" /> },
  { fam: "design", icon: <PenIcon className="h-5 w-5" /> },
  { fam: "mobile", icon: <PhoneIcon className="h-5 w-5" /> },
  { fam: "qa", icon: <TestIcon className="h-5 w-5" /> },
  { fam: "security", icon: <ShieldIcon className="h-5 w-5" /> },
  { fam: "analyst", icon: <SearchIcon className="h-5 w-5" /> },
];

const QUICK: Array<[string, string]> = [
  ["Fresher jobs", "/freshers"],
  ["Bengaluru", "/city/bengaluru"],
  ["Remote", "/remote"],
  ["Backend", "/?fam=backend"],
  ["Data", "/?fam=data"],
  ["Posted today", "/?posted=24h"],
];

export default async function Home({ searchParams }: Props) {
  const params = parseParams(await searchParams);
  const filtered = Object.entries(params).some(([k, v]) => k !== "cursor" && v);
  const nf = new Intl.NumberFormat("en-IN");

  if (filtered || params.cursor) {
    return (
      <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6">
        <h1 className="mb-6 text-3xl font-bold tracking-tight sm:text-4xl">Jobs</h1>
        <JobBrowser params={params} basePath="/" />
      </div>
    );
  }

  const [counters, roles, home, funding] = await Promise.all([getCounters(), getRoleCounts(), getHomeCounts(), fundingNews(6, 30)]);
  const tiles = ROLE_TILES.filter((t) => (roles[t.fam]?.n ?? 0) > 0);

  return (
    <>
      {/* Full-width navy search band */}
      <section className="hero-band on-navy relative z-10 border-b border-white/10">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1.5fr_1fr] lg:py-16">
          <div className="anim-in">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[13px] font-medium text-hero-muted">
              <span className="live-dot h-2 w-2 rounded-full bg-[#3ccb7d] text-[#3ccb7d]" aria-hidden />
              {nf.format(counters.today)} new jobs added in the last 24 hours
            </p>
            <h1 className="mt-5 text-4xl font-bold leading-[1.08] tracking-tight text-balance sm:text-5xl">
              New jobs, <span className="text-hero-accent">before the rush.</span>
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-hero-muted sm:text-lg">
              Openings from {nf.format(counters.companies)}+ startups, product companies and MNCs hiring in India, collected from their own career pages several times a day.
            </p>
            <div className="mt-7 max-w-2xl">
              <SearchBox action="/" size="lg" shortcut placeholder="Job title, skill or company" />
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-hero-muted">Popular:</span>
              {QUICK.map(([label, href]) => (
                <Link key={href} href={href} className="rounded-md border border-white/15 bg-white/5 px-3 py-1 font-medium text-hero-ink transition hover:bg-white/15">
                  {label}
                </Link>
              ))}
            </div>
          </div>

          <dl className="anim-in grid grid-cols-3 divide-x divide-white/10 overflow-hidden rounded-xl border border-white/12 bg-white/5 lg:grid-cols-1 lg:divide-x-0 lg:divide-y" style={{ animationDelay: "80ms" }}>
            {[
              ["New today", counters.today, true],
              ["Open tech roles", counters.open, false],
              ["Fresher-friendly", home.freshers, false],
            ].map(([label, value, accent]) => (
              <div key={String(label)} className="px-4 py-4 sm:px-6 sm:py-5">
                <dt className="text-xs text-hero-muted sm:text-sm">{label}</dt>
                <dd className={`mt-1 text-2xl font-bold tabular-nums sm:text-3xl ${accent ? "text-hero-accent" : ""}`}>{nf.format(Number(value))}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Browse by role */}
      <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6" aria-labelledby="roles-h">
        <div className="flex items-end justify-between gap-4">
          <h2 id="roles-h" className="text-2xl font-bold tracking-tight sm:text-3xl">
            Browse by role
          </h2>
          <Link href="/freshers" className="hidden items-center gap-1.5 text-sm font-bold text-accent-text hover:underline sm:inline-flex">
            Starting out? See fresher jobs <ArrowRight />
          </Link>
        </div>
        <div className="stagger mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {tiles.map((t, i) => {
            const c = roles[t.fam] as { n: number; fresh: number };
            return (
              <Link
                key={t.fam}
                href={`/?fam=${t.fam}`}
                className={`group rounded-xl border border-line bg-surface p-4 shadow-card transition hover:-translate-y-0.5 hover:border-primary hover:shadow-lift ${i >= 6 ? "hidden sm:block" : ""}`}
              >
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent-soft text-accent-text">{t.icon}</span>
                <p className="mt-3 text-[15px] font-bold leading-tight">{ROLE_FAMILY_LABELS[t.fam]}</p>
                <p className="mt-1 text-[13px] text-muted">
                  {nf.format(c.n)} open{c.fresh > 0 ? <span className="font-semibold text-fresh-text"> · {c.fresh} new this week</span> : null}
                </p>
              </Link>
            );
          })}
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-sm font-semibold text-fg-soft">Popular cities</span>
          {home.cities.slice(0, 8).map((c) => (
            <Link
              key={c.city}
              href={`/city/${c.city}`}
              className="inline-flex items-center gap-2 rounded-lg border border-line-strong bg-surface px-3 py-1.5 text-sm font-medium transition hover:border-primary"
            >
              {cityLabel(c.city)} <span className="text-xs font-medium tabular-nums text-muted">{nf.format(c.n)}</span>
            </Link>
          ))}
          <Link href="/remote" className="inline-flex items-center gap-2 rounded-lg border border-line-strong bg-surface px-3 py-1.5 text-sm font-medium transition hover:border-primary">
            Remote <span className="text-xs font-medium tabular-nums text-muted">{nf.format(home.remote)}</span>
          </Link>
        </div>
      </section>

      {/* Recently funded */}
      {FEATURES.funded && funding.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6" aria-labelledby="funded-h">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 id="funded-h" className="text-2xl font-bold tracking-tight sm:text-3xl">
                Recently funded
              </h2>
              <p className="mt-1 text-sm text-muted">Startups that just raised money usually start hiring soon after.</p>
            </div>
            <Link href="/funded" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary-text hover:underline">
              All funded startups <ArrowRight />
            </Link>
          </div>
          <div className="mt-5">
            <FundingList items={funding} />
          </div>
        </section>
      )}

      {/* Latest jobs */}
      <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6" aria-labelledby="latest-h">
        <h2 id="latest-h" className="mb-5 text-2xl font-bold tracking-tight sm:text-3xl">
          Latest jobs
        </h2>
        <JobBrowser params={params} basePath="/" searchShortcut={false} />
      </section>
    </>
  );
}
