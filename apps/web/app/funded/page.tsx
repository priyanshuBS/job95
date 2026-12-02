import type { Metadata } from "next";
import Link from "next/link";
import { COMPANY_TYPE_LABEL } from "@job95/core";
import { Badge, CompanyLogo } from "@/components/JobCard";
import { JobBrowser } from "@/components/JobBrowser";
import { hotCompanies, parseParams } from "@/lib/queries";
import { telegramBotUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Recently funded companies hiring in India",
  description: "Startups that just raised funding and are hiring in India. Funded companies hire fast, so apply early.",
  alternates: { canonical: "/funded" },
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const usd = (n: number) => (n >= 1e9 ? `$${(n / 1e9).toFixed(1)}B` : n >= 1e6 ? `$${Math.round(n / 1e6)}M` : `$${Math.round(n / 1e3)}K`);

export default async function Funded({ searchParams }: Props) {
  const companies = await hotCompanies();
  return (
    <>
      <section className="py-4">
        <h1 className="text-3xl font-extrabold tracking-tight">Recently funded &amp; hiring</h1>
        <p className="muted mt-2 max-w-3xl">
          Fresh funding usually means a hiring spree. Job95 reads funding news every day, matches it to the company&apos;s careers page and starts tracking their jobs automatically.
        </p>
        <a href={telegramBotUrl("funded")} target="_blank" rel="noopener" className="mt-4 inline-block rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white">
          Alert me about funded companies
        </a>
      </section>

      {companies.length === 0 ? (
        <div className="card rounded-xl p-8 text-center">
          <p className="font-semibold">Funding tracking is warming up.</p>
          <p className="muted mt-1 text-sm">Recently funded companies will appear here as funding news is processed.</p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {companies.map((c) => (
            <Link key={c.slug} href={`/companies/${c.slug}`} className="card flex gap-3 rounded-xl p-4 hover:shadow-md">
              <CompanyLogo name={c.name} logoUrl={c.logoUrl} />
              <div className="min-w-0">
                <p className="font-semibold">{c.name}</p>
                <p className="muted text-sm">
                  {c.lastFundingRound ?? "Funding"}
                  {c.lastFundingAmountUsd ? ` · ${usd(c.lastFundingAmountUsd)}` : ""}
                  {c.lastFundingAt ? ` · ${new Date(c.lastFundingAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}` : ""}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Badge tone="green">{c.openJobs} open jobs</Badge>
                  {c.isYc && <Badge tone="orange">YC</Badge>}
                  {COMPANY_TYPE_LABEL[c.companyType] && <Badge>{COMPANY_TYPE_LABEL[c.companyType]}</Badge>}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {companies.length > 0 && (
        <>
          <h2 className="mt-10 text-lg font-bold">Latest jobs at funded companies</h2>
          <JobBrowser params={{ ...parseParams(await searchParams), funded: true }} basePath="/funded" hidden={["funded"]} telegramStart="funded" />
        </>
      )}
    </>
  );
}
