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
import { getCounters, getHomeCounts, getRoleCounts, parseParams } from "@/lib/queries";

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
        <h1 className="mb-6 text-3xl font-extrabold tracking-tight sm:text-4xl">Jobs</h1>
        <JobBrowser params={params} basePath="/" />
      </div>
    );
  }

  const [counters, roles, home] = await Promise.all([getCounters(), getRoleCounts(), getHomeCounts()]);
  const tiles = ROLE_TILES.filter((t) => (roles[t.fam]?.n ?? 0) > 0);

  return (
    <>
      {/* Search banner */}
      <section className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        <div className="hero-band overflow-hidden rounded-3xl px-6 py-10 sm:px-10 sm:py-14">
          <div className="grid items-end gap-10 lg:grid-cols-[1.4fr_1fr]">
            <div>
              <h1 className="text-4xl font-extrabold leading-[1.05] tracking-tight text-balance sm:text-5xl lg:text-6xl">
                New jobs, <span className="text-saffron">before the rush.</span>
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-hero-muted sm:text-lg">
                Fresh openings from {nf.format(counters.companies)}+ startups, product companies and MNCs hiring in India, straight from their own career pages. Apply
                early, while the applicant list is still short.
              </p>
              <form action="/" method="get" role="search" className="mt-7 max-w-2xl">
                <div className="flex gap-2 rounded-2xl bg-white p-1.5 shadow-lift">
                  <label className="relative min-w-0 flex-1">
                    <span className="sr-only">Search jobs</span>
                    <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#6a668e]" />
                    <input
                      type="search"
                      name="q"
                      maxLength={100}
                      placeholder="What job are you looking for?"
                      className="h-12 w-full rounded-xl border-0 bg-transparent pl-11 pr-3 text-base text-[#1f1b4d] outline-none placeholder:text-[#8a86a8] focus-visible:outline-none"
                      style={{ background: "transparent", border: 0 }}
                    />
                  </label>
                  <button type="submit" className="btn-primary h-12 rounded-xl px-6 font-bold">
                    Search
                  </button>
                </div>
              </form>
              <div className="mt-4 flex flex-wrap gap-2">
                {QUICK.map(([label, href]) => (
                  <Link key={href} href={href} className="rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-sm font-semibold text-hero-ink transition hover:bg-white/20">
                    {label}
                  </Link>
                ))}
              </div>
            </div>

            <dl className="grid grid-cols-3 gap-3 lg:grid-cols-1">
              <div className="rounded-2xl bg-white/10 px-3 py-3 sm:px-5 sm:py-4">
                <dt className="text-xs text-hero-muted sm:text-sm">New today</dt>
                <dd className="mt-1 text-2xl font-extrabold tabular-nums sm:text-3xl text-saffron">{nf.format(counters.today)}</dd>
              </div>
              <div className="rounded-2xl bg-white/10 px-3 py-3 sm:px-5 sm:py-4">
                <dt className="text-xs text-hero-muted sm:text-sm">Open roles</dt>
                <dd className="mt-1 text-2xl font-extrabold tabular-nums sm:text-3xl">{nf.format(counters.open)}</dd>
              </div>
              <div className="rounded-2xl bg-white/10 px-3 py-3 sm:px-5 sm:py-4">
                <dt className="text-xs text-hero-muted sm:text-sm">For freshers</dt>
                <dd className="mt-1 text-2xl font-extrabold tabular-nums sm:text-3xl">{nf.format(home.freshers)}</dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {/* Browse by role */}
      <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6" aria-labelledby="roles-h">
        <div className="flex items-end justify-between gap-4">
          <h2 id="roles-h" className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            Browse by role
          </h2>
          <Link href="/freshers" className="hidden items-center gap-1.5 text-sm font-bold text-saffron-text hover:underline sm:inline-flex">
            Starting out? See fresher jobs <ArrowRight />
          </Link>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {tiles.map((t, i) => {
            const c = roles[t.fam] as { n: number; fresh: number };
            return (
              <Link
                key={t.fam}
                href={`/?fam=${t.fam}`}
                className={`group rounded-2xl border border-line bg-surface p-4 shadow-card transition hover:-translate-y-0.5 hover:border-saffron ${i >= 6 ? "hidden sm:block" : ""}`}
              >
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-saffron-soft text-saffron-text">{t.icon}</span>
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
              className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface px-3.5 py-1.5 text-sm font-semibold transition hover:border-saffron"
            >
              {cityLabel(c.city)} <span className="text-xs font-medium tabular-nums text-muted">{nf.format(c.n)}</span>
            </Link>
          ))}
          <Link href="/remote" className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface px-3.5 py-1.5 text-sm font-semibold transition hover:border-saffron">
            Remote <span className="text-xs font-medium tabular-nums text-muted">{nf.format(home.remote)}</span>
          </Link>
        </div>
      </section>

      {/* Latest jobs */}
      <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6" aria-labelledby="latest-h">
        <h2 id="latest-h" className="mb-5 text-2xl font-extrabold tracking-tight sm:text-3xl">
          Latest jobs
        </h2>
        <JobBrowser params={params} basePath="/" />
      </section>
    </>
  );
}
