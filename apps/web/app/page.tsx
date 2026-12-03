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

/** Soft background + ink per role, all within the warm palette. */
const TINTS: Record<RoleFamily, [string, string]> = {
  swe: ["#f9e3d8", "#a8432a"],
  backend: ["#e2eee5", "#2c6643"],
  frontend: ["#e3edf5", "#2b5b80"],
  data: ["#f3e8d6", "#82540f"],
  ml: ["#eee4f5", "#663b8e"],
  devops: ["#dfefed", "#21655f"],
  product: ["#f9e4e7", "#9c2f46"],
  design: ["#f5e5ef", "#8d306a"],
  mobile: ["#e6e9f5", "#38498d"],
  qa: ["#ebeed9", "#566519"],
  security: ["#ebe6e0", "#4c4239"],
  analyst: ["#f3ead5", "#745614"],
} as Record<RoleFamily, [string, string]>;

const ROLE_TILES: Array<{ fam: RoleFamily; icon: React.ReactNode }> = [
  { fam: "swe", icon: <CodeIcon className="h-4 w-4" /> },
  { fam: "backend", icon: <ServerIcon className="h-4 w-4" /> },
  { fam: "frontend", icon: <LayoutIcon className="h-4 w-4" /> },
  { fam: "data", icon: <ChartIcon className="h-4 w-4" /> },
  { fam: "ml", icon: <BrainIcon className="h-4 w-4" /> },
  { fam: "devops", icon: <CloudIcon className="h-4 w-4" /> },
  { fam: "product", icon: <CompassIcon className="h-4 w-4" /> },
  { fam: "design", icon: <PenIcon className="h-4 w-4" /> },
  { fam: "mobile", icon: <PhoneIcon className="h-4 w-4" /> },
  { fam: "qa", icon: <TestIcon className="h-4 w-4" /> },
  { fam: "security", icon: <ShieldIcon className="h-4 w-4" /> },
  { fam: "analyst", icon: <SearchIcon className="h-4 w-4" /> },
];

const LEVEL_TILES = [
  { exp: "fresher", kicker: "New grads", label: "Fresher" },
  { exp: "0-1", kicker: "Starting out", label: "0–1 year" },
  { exp: "1-2", kicker: "Junior", label: "1–2 years" },
  { exp: "2-3", kicker: "Growing", label: "2–3 years" },
  { exp: "3-4", kicker: "Mid-level", label: "3–4 years" },
] as const;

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
      <section className="hero-band relative">
        <div className="mx-auto max-w-7xl px-4 pt-12 text-center sm:px-6 sm:pt-16 lg:pt-20">
          <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-1.5 text-[13px] font-medium text-fg-soft">
            <span className="live-dot h-2 w-2 rounded-full bg-fresh text-fresh" aria-hidden />
            <span>
              <b className="font-bold text-fg">{nf.format(counters.today)}</b> new jobs in the last 24 hours
            </span>
          </p>
          <h1 className="mx-auto mt-6 max-w-4xl text-[2.6rem] font-extrabold leading-[1.02] text-balance sm:text-6xl lg:text-7xl">
            New jobs, <span className="text-primary">before the rush.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
            Discover new roles at {nf.format(counters.companies)}+ top startups, product companies and MNCs across India. Fresh openings every day, so you can apply early.
          </p>

          {/* Search sits above everything that follows, so its panels never get covered. */}
          <div className="relative z-30 mt-8 sm:mt-10">
            <HeroSearch cities={home.cities.slice(0, 8).map((c) => ({ value: c.city, label: cityLabel(c.city), n: c.n }))} remote={home.remote} />
          </div>

          <p className="mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[13.5px] text-muted">
            <span>
              <b className="font-semibold text-fg-soft">{nf.format(counters.open)}</b> open roles
            </span>
            <span aria-hidden>·</span>
            <span>
              <b className="font-semibold text-fg-soft">{nf.format(home.levels.early)}</b> for 0–4 yrs
            </span>
            <span aria-hidden>·</span>
            <span>Free, no sign-up</span>
            {updated && (
              <>
                <span aria-hidden className="hidden sm:inline">
                  ·
                </span>
                <span className="hidden sm:inline">Updated {updated}</span>
              </>
            )}
          </p>
        </div>

        {/* Browse by role: pills with a soft coloured icon. Wraps on desktop, swipes on phones. */}
        <nav aria-label="Browse by role" className="mx-auto mt-10 max-w-6xl sm:px-6">
          <ul className="no-scrollbar flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 pb-1 sm:flex-wrap sm:justify-center sm:overflow-visible sm:px-0">
            {tiles.map((t) => {
              const c = roles[t.fam] as { n: number; fresh: number };
              const tint = TINTS[t.fam];
              return (
                <li key={t.fam} className="shrink-0 snap-start">
                  <Link
                    href={`/?fam=${t.fam}`}
                    title={`${ROLE_FAMILY_LABELS[t.fam]}: ${nf.format(c.n)} open`}
                    className="group inline-flex items-center gap-2.5 rounded-full border border-line bg-surface py-1.5 pl-1.5 pr-4 text-sm font-medium text-fg transition duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-card"
                  >
                    <span className="grid h-8 w-8 place-items-center rounded-full transition-transform duration-200 group-hover:scale-110" style={{ background: tint[0], color: tint[1] }}>
                      {t.icon}
                    </span>
                    <span className="whitespace-nowrap">{SHORT[t.fam] ?? ROLE_FAMILY_LABELS[t.fam]}</span>
                    <span className="text-xs tabular-nums text-muted">{nf.format(c.n)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="no-scrollbar mx-auto mt-3 flex max-w-6xl items-center gap-x-1 gap-y-1 overflow-x-auto px-4 pb-10 pt-1 text-sm sm:flex-wrap sm:justify-center sm:overflow-visible sm:px-6 [&>*]:shrink-0">
          <span className="mr-1 font-medium text-muted">Popular cities:</span>
          {home.cities.slice(0, 7).map((c) => (
            <Link key={c.city} href={`/city/${c.city}`} className="rounded-full px-2.5 py-1 font-medium text-fg-soft transition hover:bg-surface hover:text-primary-text">
              {cityLabel(c.city)}
            </Link>
          ))}
          <Link href="/remote" className="rounded-full px-2.5 py-1 font-medium text-fg-soft transition hover:bg-surface hover:text-primary-text">
            Remote
          </Link>
          <Link href="/freshers" className="ml-1 inline-flex items-center gap-1 rounded-full bg-primary-soft px-3 py-1 font-semibold text-primary-text transition hover:brightness-95">
            Fresher jobs <ArrowRight />
          </Link>
        </div>
      </section>

      {/* Jobs by experience: most visitors are freshers or have up to 4 years, so this sits right below the hero. */}
      <section className="mx-auto max-w-7xl px-4 pt-10 sm:px-6" aria-labelledby="levels-h">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 id="levels-h" className="text-2xl font-bold sm:text-3xl">
              Jobs for your experience
            </h2>
            <p className="mt-1 text-sm text-muted">Fresher to 4 years: pick yours and see roles that fit.</p>
          </div>
          <Link href="/early-career" className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-primary-text hover:underline">
            All 0–4 yrs <ArrowRight />
          </Link>
        </div>
        <ul className="no-scrollbar -mx-4 mt-5 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-5">
          {LEVEL_TILES.map((t) => (
            <li key={t.exp} className="w-[44%] shrink-0 snap-start sm:w-auto">
              <Link
                href={`/early-career?exp=${t.exp}`}
                className="group flex h-full flex-col rounded-[20px] border border-line bg-surface p-4 transition duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-card"
              >
                <span className="text-xs font-semibold uppercase tracking-wide text-muted">{t.kicker}</span>
                <span className="mt-1 font-display text-xl font-bold text-fg">{t.label}</span>
                <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-text">
                  {nf.format(home.levels[t.exp])} jobs <ArrowRight />
                </span>
              </Link>
            </li>
          ))}
        </ul>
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
