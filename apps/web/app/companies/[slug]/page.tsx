import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { COMPANY_TYPE_LABEL } from "@job95/core";
import { Badge, CompanyLogo, JobCard } from "@/components/JobCard";
import { getCompany } from "@/lib/queries";

export const revalidate = 600;
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ slug: string }> };

const usd = (n: number) => (n >= 1e9 ? `$${(n / 1e9).toFixed(1)}B` : n >= 1e6 ? `$${Math.round(n / 1e6)}M` : `$${Math.round(n / 1e3)}K`);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await getCompany((await params).slug);
  if (!data) return { title: "Company not found" };
  const { company, jobs } = data;
  return {
    title: `${company.name} jobs in India (${jobs.length} open)`,
    description: `${jobs.length} open jobs at ${company.name} in India, from ${company.name}'s official careers page. Updated several times a day.`,
    alternates: { canonical: `/companies/${company.slug}` },
    robots: jobs.length === 0 ? { index: false, follow: true } : undefined,
  };
}

export default async function CompanyPage({ params }: Props) {
  const data = await getCompany((await params).slug);
  if (!data) notFound();
  const { company, jobs, funding } = data;
  const tech = jobs.filter((j) => j.roleCategory !== "non_tech");
  const other = jobs.filter((j) => j.roleCategory === "non_tech");

  return (
    <div>
      <nav className="muted text-sm"><Link href="/" className="hover:underline">Jobs</Link> › Companies</nav>
      <header className="card mt-4 flex flex-wrap items-center gap-4 rounded-xl p-5">
        <CompanyLogo name={company.name} logoUrl={company.logoUrl} size={64} />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-extrabold">{company.name}</h1>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {COMPANY_TYPE_LABEL[company.companyType] && <Badge>{COMPANY_TYPE_LABEL[company.companyType]}</Badge>}
            {company.isYc && <Badge tone="orange">Y Combinator{company.ycBatch ? ` ${company.ycBatch}` : ""}</Badge>}
            {company.isHot && <Badge tone="amber">🔥 Recently funded</Badge>}
            {company.teamSize && <Badge>~{company.teamSize} people</Badge>}
          </div>
          {company.lastFundingRound && (
            <p className="muted mt-2 text-sm">
              Latest funding: {company.lastFundingRound}
              {company.lastFundingAmountUsd ? ` · ${usd(company.lastFundingAmountUsd)}` : ""}
              {company.lastFundingAt ? ` · ${new Date(company.lastFundingAt).toLocaleDateString("en-IN", { month: "short", year: "numeric" })}` : ""}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-1 text-sm">
          {company.domain && <a href={`https://${company.domain}`} target="_blank" rel="noopener nofollow" className="underline">{company.domain}</a>}
          {company.careersUrl && <a href={company.careersUrl} target="_blank" rel="noopener nofollow" className="underline">Careers page</a>}
        </div>
      </header>

      {funding.length > 0 && (
        <section className="card mt-4 rounded-xl p-5 text-sm">
          <h2 className="font-bold">Funding</h2>
          <ul className="mt-2 space-y-1">
            {funding.map((f) => (
              <li key={f.id}>
                {f.round ?? "Funding"}{f.amountUsd ? ` · ${usd(f.amountUsd)}` : ""}
                {f.announcedAt ? ` · ${new Date(f.announcedAt).toLocaleDateString("en-IN")}` : ""}
                {f.investors.length ? <span className="muted"> · {f.investors.slice(0, 4).join(", ")}</span> : null}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-8">
        <h2 className="text-lg font-bold">Open tech &amp; semi-tech jobs ({tech.length})</h2>
        <div className="mt-3 space-y-3">
          {tech.length ? tech.map((j) => <JobCard key={j.id} job={j} headingLevel={3} />) : <p className="muted text-sm">No open tech roles right now.</p>}
        </div>
      </section>
      {other.length > 0 && (
        <section className="mt-8">
          <h2 className="text-lg font-bold">Other roles ({other.length})</h2>
          <div className="mt-3 space-y-3">
            {other.map((j) => (
              <JobCard key={j.id} job={j} headingLevel={3} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
