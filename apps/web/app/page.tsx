import type { Metadata } from "next";
import { JobBrowser } from "@/components/JobBrowser";
import { getCounters, parseParams } from "@/lib/queries";
import { TAGLINE, telegramBotUrl, telegramChannelUrl } from "@/lib/site";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const p = parseParams(await searchParams);
  // Paginated / free-text result pages shouldn't compete with the main page in search.
  return p.cursor || p.q ? { robots: { index: false, follow: true } } : {};
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="card rounded-xl px-4 py-3">
      <p className="text-2xl font-extrabold tabular-nums">{value}</p>
      <p className="muted text-xs">{label}</p>
    </div>
  );
}

export default async function Home({ searchParams }: Props) {
  const params = parseParams(await searchParams);
  const counters = await getCounters();
  const channel = telegramChannelUrl();
  const nf = new Intl.NumberFormat("en-IN");

  return (
    <>
      <section className="grid gap-6 py-6 md:grid-cols-[1fr_auto] md:items-end">
        <div>
          <p className="text-sm font-semibold text-brand-700 dark:text-emerald-400">Fresh jobs in India, straight from employers</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-5xl">{TAGLINE}</h1>
          <p className="muted mt-3 max-w-2xl">
            Job95 checks the official hiring pages of startups, product companies, MNCs, YC and recently funded companies several times a day, so you see new
            openings within hours and apply early. Every job links to the company&apos;s own apply page.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <a href={telegramBotUrl()} target="_blank" rel="noopener" className="rounded-lg bg-brand-700 px-5 py-2.5 font-semibold text-white hover:bg-brand-800">
              Join on Telegram
            </a>
            {channel && (
              <a href={channel} target="_blank" rel="noopener" className="card rounded-lg px-5 py-2.5 font-semibold">
                Follow the channel
              </a>
            )}
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3 md:grid-cols-1">
          <Stat value={nf.format(counters.today)} label="jobs added today" />
          <Stat value={nf.format(counters.open)} label="open tech & semi-tech jobs" />
          <Stat value={nf.format(counters.companies)} label="companies tracked" />
        </div>
      </section>

      <JobBrowser params={params} basePath="/" />
    </>
  );
}
