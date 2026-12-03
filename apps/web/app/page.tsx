import type { Metadata } from "next";
import Link from "next/link";
import { ROLE_FAMILY_LABELS, timeAgo, type RoleFamily } from "@job95/core";
import { cityLabel, resultsTitle } from "@/components/Filters";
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
import { HeroSearch } from "@/components/HeroSearch";
import { FundingList } from "@/components/FundingList";
import { fundingNews, getCounters, getHomeCounts, getRoleCounts, parseParams } from "@/lib/queries";
import { FEATURES } from "@/lib/site";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const p = parseParams(await searchParams);
  return p.cursor || p.q ? { robots: { index: false, follow: true } } : {};
}

const SHORT: Partial<Record<RoleFamily, string>> = {
  swe: "Software",
  data: "Data",
  ml: "ML / AI",
  devops: "DevOps",
  product: "Product",
  design: "Design",
  qa: "QA",
};

const ROLE_TILES: Array<{ fam: RoleFamily; icon: React.ReactNode }> = [
  { fam: "swe", icon: <CodeIcon className="h-[22px] w-[22px]" /> },
  { fam: "backend", icon: <ServerIcon className="h-[22px] w-[22px]" /> },
  { fam: "frontend", icon: <LayoutIcon className="h-[22px] w-[22px]" /> },
  { fam: "data", icon: <ChartIcon className="h-[22px] w-[22px]" /> },
  { fam: "ml", icon: <BrainIcon className="h-[22px] w-[22px]" /> },
  { fam: "devops", icon: <CloudIcon className="h-[22px] w-[22px]" /> },
  { fam: "product", icon: <CompassIcon className="h-[22px] w-[22px]" /> },
  { fam: "design", icon: <PenIcon className="h-[22px] w-[22px]" /> },
  { fam: "mobile", icon: <PhoneIcon className="h-[22px] w-[22px]" /> },
  { fam: "qa", icon: <TestIcon className="h-[22px] w-[22px]" /> },
  { fam: "security", icon: <ShieldIcon className="h-[22px] w-[22px]" /> },
  { fam: "analyst", icon: <SearchIcon className="h-[22px] w-[22px]" /> },
];

export default async function Home({ searchParams }: Props) {
  const params = parseParams(await searchParams);
  const filtered = Object.entries(params).some(([k, v]) => k !== "cursor" && v);
  const nf = new Intl.NumberFormat("en-IN");

  if (filtered || params.cursor) {
    return (
      <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6">
        <h1 className="mb-6 text-3xl font-bold text-balance sm:text-4xl">{resultsTitle(params)}</h1>
        <JobBrowser params={params} basePath="/" />
      </div>
    );
  }

  const [counters, roles, home, funding] = await Promise.all([getCounters(), getRoleCounts(), getHomeCounts(), fundingNews(3, 30)]);
  const tiles = ROLE_TILES.filter((t) => (roles[t.fam]?.n ?? 0) > 0);
  const updated = counters.lastCrawl ? timeAgo(new Date(counters.lastCrawl.replace(" ", "T").replace(/\+00$/, "Z"))) : null;

  return (
    <>
      {/* Hero: one centred search, Airbnb-style */}
      <section className="hero-band relative z-10">
        <div className="mx-auto max-w-7xl px-4 pb-6 pt-12 text-center sm:px-6 sm:pt-16 lg:pt-20">
          <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-1.5 text-[13px] font-medium text-fg-soft shadow-card">
            <span className="live-dot h-2 w-2 rounded-full bg-fresh text-fresh" aria-hidden />
            <span>
              <b className="font-bold text-fg">{nf.format(counters.today)}</b> new jobs in the last 24 hours
            </span>
          </p>
          <h1 className="mx-auto mt-6 max-w-4xl text-[2.6rem] font-extrabold leading-[1.02] text-balance sm:text-6xl lg:text-7xl">
            New jobs, <span className="text-primary">before the rush.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
            Fresh openings from {nf.format(counters.companies)}+ companies hiring in India, straight from their own career pages, several times a day.
          </p>
          <div className="anim-in mt-8 sm:mt-10" style={{ animationDelay: "120ms" }}>
            <HeroSearch cities={home.cities.slice(0, 12).map((c) => ({ value: c.city, label: cityLabel(c.city), n: c.n }))} remote={home.remote} />
          </div>
          <p className="anim-in mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[13.5px] text-muted" style={{ animationDelay: "160ms" }}>
            <span>
              <b className="font-semibold text-fg-soft">{nf.format(counters.open)}</b> open roles
            </span>
            <span aria-hidden>·</span>
            <span>
              <b className="font-semibold text-fg-soft">{nf.format(home.freshers)}</b> fresher-friendly
            </span>
            <span aria-hidden>·</span>
            <span>Free, no sign-up</span>
            {updated && (
              <>
                <span aria-hidden>·</span>
                <span>Updated {updated}</span>
              </>
            )}
          </p>
        </div>

        {/* Role categories: icon row, scrolls sideways on phones */}
        <nav aria-label="Browse by role" className="mx-auto max-w-7xl px-4 sm:px-6">
          <ul className="no-scrollbar -mx-4 flex snap-x gap-1 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:justify-center-safe sm:gap-1 sm:px-0">
            {tiles.map((t) => {
              const c = roles[t.fam] as { n: number; fresh: number };
              return (
                <li key={t.fam} className="snap-start">
                  <Link
                    href={`/?fam=${t.fam}`}
                    title={ROLE_FAMILY_LABELS[t.fam]}
                    className="group flex min-w-[5.25rem] flex-col items-center gap-1.5 border-b-2 border-transparent px-3 pb-3 pt-2 text-center text-[13px] font-medium text-muted transition hover:border-line-strong hover:text-fg"
                  >
                    <span className="grid h-9 w-9 place-items-center rounded-xl text-fg-soft transition group-hover:scale-110 group-hover:text-primary">{t.icon}</span>
                    <span className="whitespace-nowrap">{SHORT[t.fam] ?? ROLE_FAMILY_LABELS[t.fam]}</span>
                    <span className="whitespace-nowrap text-[11.5px] tabular-nums text-muted">
                      {nf.format(c.n)}
                      {c.fresh > 0 && <span className="font-semibold text-fresh-text"> · {c.fresh} new</span>}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="no-scrollbar mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-4 py-6 sm:flex-wrap sm:justify-center sm:overflow-visible sm:px-6 [&>*]:shrink-0">
          <span className="mr-1 text-sm font-semibold text-fg-soft">Popular cities</span>
          {home.cities.slice(0, 7).map((c) => (
            <Link
              key={c.city}
              href={`/city/${c.city}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-1.5 text-sm font-medium shadow-card transition hover:-translate-y-0.5 hover:border-primary"
            >
              {cityLabel(c.city)} <span className="text-xs tabular-nums text-muted">{nf.format(c.n)}</span>
            </Link>
          ))}
          <Link href="/remote" className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-1.5 text-sm font-medium shadow-card transition hover:-translate-y-0.5 hover:border-primary">
            Remote <span className="text-xs tabular-nums text-muted">{nf.format(home.remote)}</span>
          </Link>
          <Link href="/freshers" className="inline-flex items-center gap-1.5 rounded-full border border-transparent bg-primary-soft px-3.5 py-1.5 text-sm font-semibold text-primary-text transition hover:-translate-y-0.5">
            Fresher jobs <ArrowRight />
          </Link>
        </div>
      </section>

      {/* Recently funded: one row, so jobs stay close */}
      {FEATURES.funded && funding.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-10 sm:px-6" aria-labelledby="funded-h">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 id="funded-h" className="text-2xl font-bold sm:text-3xl">
                Recently funded
              </h2>
              <p className="mt-1 text-sm text-muted">Startups that just raised money usually start hiring soon after.</p>
            </div>
            <Link href="/funded" className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-primary-text hover:underline">
              See all <ArrowRight />
            </Link>
          </div>
          <div className="mt-5">
            <FundingList items={funding} row />
          </div>
        </section>
      )}

      {/* Latest jobs */}
      <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6" aria-labelledby="latest-h">
        <div className="mb-5 flex items-end justify-between gap-4">
          <h2 id="latest-h" className="text-2xl font-bold sm:text-3xl">
            Latest jobs
          </h2>
          <Link href="/?posted=24h" className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-primary-text hover:underline">
            Only today&apos;s <ArrowRight />
          </Link>
        </div>
        <JobBrowser params={params} basePath="/" searchShortcut={false} />
      </section>
    </>
  );
}
