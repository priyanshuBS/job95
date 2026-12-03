import type { Metadata } from "next";
import Link from "next/link";
import { COMPANY_TYPE_LABEL } from "@job95/core";
import { Badge, CompanyLogo } from "@/components/JobCard";
import { JobBrowser } from "@/components/JobBrowser";
import { hotCompanies, parseParams } from "@/lib/queries";
import { notFound } from "next/navigation";
import { FEATURES, telegramBotUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Recently funded startups hiring in India",
  description: "Startups that just raised funding and are hiring in India. Funded companies hire fast, so apply early.",
  alternates: { canonical: "/funded" },
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const usd = (n: number) => (n >= 1e9 ? `$${(n / 1e9).toFixed(1)}B` : n >= 1e6 ? `$${Math.round(n / 1e6)}M` : `$${Math.round(n / 1e3)}K`);

export default async function Funded({ searchParams }: Props) {
  if (!FEATURES.funded) notFound();
  const companies = await hotCompanies();
  const params = parseParams(await searchParams);
  return (
    <>
      <section className="relative overflow-hidden border-b border-line">
        <div className="hidden pointer-events-none absolute inset-0 opacity-50 [mask-image:linear-gradient(to_bottom,black,transparent)]" aria-hidden />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 pb-10 pt-10 md:pt-14">
          <p className="text-sm font-bold text-fg-soft">Funding radar</p>
          <h1 className="mt-3 max-w-3xl text-4xl font-extrabold leading-[1.02] tracking-tight sm:text-5xl">
            Just raised. <span className="text-saffron-text">Now hiring.</span>
          </h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted">
            A fresh funding round usually means a hiring spree. We read funding news every day, find the company&apos;s careers page and start tracking its jobs
            automatically.
          </p>
          <a href={telegramBotUrl("funded")} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex rounded-full btn-primary px-5 py-2.5 text-sm font-bold">
            Alert me about funded startups
          </a>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-8">
        {companies.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line-strong bg-surface px-6 py-14 text-center">
            <p className="text-2xl font-bold">The radar is warming up</p>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted">Recently funded companies appear here automatically as funding news is processed, usually within a day of the announcement.</p>
          </div>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {companies.map((c) => (
                <Link key={c.slug} href={`/companies/${c.slug}`} className="group rounded-2xl border border-line bg-surface p-5 transition hover:-translate-y-0.5 hover:border-line-strong hover:shadow-soft">
                  <div className="flex items-center gap-3">
                    <CompanyLogo name={c.name} logoUrl={c.logoUrl} />
                    <div className="min-w-0">
                      <p className="truncate text-lg font-bold group-hover:underline group-hover:decoration-primary group-hover:decoration-2 group-hover:underline-offset-4">{c.name}</p>
                      <p className="text-xs text-muted">{COMPANY_TYPE_LABEL[c.companyType] || "Company"}</p>
                    </div>
                  </div>
                  <div className="mt-4 flex items-end justify-between">
                    <div>
                      <p className="tabular-nums text-xl font-bold">{c.lastFundingAmountUsd ? usd(c.lastFundingAmountUsd) : "Undisclosed"}</p>
                      <p className="text-xs text-muted">
                        {c.lastFundingRound ?? "Funding"}
                        {c.lastFundingAt ? ` · ${new Date(c.lastFundingAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}` : ""}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <Badge tone="fresh">{c.openJobs} open roles</Badge>
                      {c.isYc && <Badge tone="saffron">YC</Badge>}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
            <h2 className="mb-5 mt-14 text-3xl font-extrabold tracking-tight">Jobs at funded startups</h2>
            <JobBrowser params={{ ...params, funded: true }} basePath="/funded" hidden={["funded"]} telegramStart="funded" />
          </>
        )}
      </div>
    </>
  );
}
