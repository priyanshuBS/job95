import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FundingList } from "@/components/FundingList";
import { TelegramIcon } from "@/components/Icons";
import { JobBrowser } from "@/components/JobBrowser";
import { countJobs, fundingNews, parseParams } from "@/lib/queries";
import { FEATURES, telegramBotUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Recently funded startups in India",
  description: "Indian startups that just raised funding, with their open jobs. Funded companies hire fast, so apply early.",
  alternates: { canonical: "/funded" },
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Funded({ searchParams }: Props) {
  if (!FEATURES.funded) notFound();
  const params = parseParams(await searchParams);
  const [items, fundedJobs] = await Promise.all([fundingNews(30, 60), countJobs({ funded: true })]);

  return (
    <>
      <section className="hero-band on-navy border-b border-white/10">
        <div className="anim-in mx-auto max-w-7xl px-4 py-12 sm:px-6">
          <h1 className="max-w-3xl text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl">
            Just raised. <span className="text-hero-accent">Now hiring.</span>
          </h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-hero-muted">
            Indian startups that announced a funding round in the last 60 days. We read funding news every day and start tracking each company&apos;s career page
            automatically.
          </p>
          <a href={telegramBotUrl("funded")} target="_blank" rel="noopener noreferrer" className="btn-primary mt-6 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold">
            <TelegramIcon /> Get alerts for funded startups
          </a>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 pt-10 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="text-2xl font-bold tracking-tight">Latest funding rounds</h2>
          <p className="text-sm text-muted">{items.length} rounds in the last 60 days · updated twice a day</p>
        </div>
        <div className="mt-5">
          {items.length ? (
            <FundingList items={items} />
          ) : (
            <p className="rounded-xl border border-dashed border-line-strong bg-surface p-8 text-center text-muted">New funding rounds appear here within a day of being announced.</p>
          )}
        </div>
        <p className="mt-3 text-xs text-muted">Collected automatically from public news. Amounts are as reported.</p>

        {fundedJobs > 0 && (
          <section className="mt-14" aria-labelledby="fj-h">
            <h2 id="fj-h" className="mb-5 text-2xl font-bold tracking-tight">
              Open jobs at funded companies
            </h2>
            <JobBrowser params={{ ...params, funded: true }} basePath="/funded" hidden={["funded"]} telegramStart="funded" />
          </section>
        )}
      </div>
    </>
  );
}
