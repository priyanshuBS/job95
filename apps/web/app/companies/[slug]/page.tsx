import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { COMPANY_TYPE_LABEL } from "@job95/core";
import { ArrowUpRight } from "@/components/Icons";
import { Badge, CompanyLogo, JobCard } from "@/components/JobCard";
import { getCompany } from "@/lib/queries";
import { telegramBotUrl } from "@/lib/site";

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

function Stat({ value, label }: { value: string | number; label: string }) {
  return (
    <div>
      <p className="font-mono text-2xl font-bold tabular-nums">{value}</p>
      <p className="text-xs text-muted">{label}</p>
    </div>
  );
}

export default async function CompanyPage({ params }: Props) {
  const data = await getCompany((await params).slug);
  if (!data) notFound();
  const { company, jobs, funding } = data;
  const tech = jobs.filter((j) => j.roleCategory !== "non_tech");
  const other = jobs.filter((j) => j.roleCategory === "non_tech");
  const fresherCount = jobs.filter((j) => j.isFresherFriendly).length;
  const newThisWeek = jobs.filter((j) => Date.now() - j.firstSeenAt.getTime() < 7 * 86_400_000).length;

  return (
    <div>
      <header className="relative overflow-hidden border-b border-line">
        <div className="grid-lines pointer-events-none absolute inset-0 opacity-50 [mask-image:linear-gradient(to_bottom,black,transparent)]" aria-hidden />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 pb-10 pt-8">
          <nav className="font-mono text-xs text-muted" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-fg">Jobs</Link> <span aria-hidden>/</span> Companies
          </nav>
          <div className="mt-6 flex flex-wrap items-center gap-5">
            <CompanyLogo name={company.name} logoUrl={company.logoUrl} size={72} />
            <div className="min-w-0 flex-1">
              <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">{company.name}</h1>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {COMPANY_TYPE_LABEL[company.companyType] && <Badge>{COMPANY_TYPE_LABEL[company.companyType]}</Badge>}
                {company.isYc && <Badge tone="amber">Y Combinator{company.ycBatch ? ` ${company.ycBatch}` : ""}</Badge>}
                {company.isHot && <Badge tone="hot">Recently funded</Badge>}
                {company.teamSize && <Badge>~{company.teamSize} people</Badge>}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {company.domain && (
                <a href={`https://${company.domain}`} target="_blank" rel="noopener nofollow" className="inline-flex items-center gap-1 rounded-full border border-line-strong bg-surface px-4 py-2 text-sm font-semibold hover:border-primary">
                  Website <ArrowUpRight />
                </a>
              )}
              <a href={telegramBotUrl()} target="_blank" rel="noopener" className="rounded-full btn-primary px-4 py-2 text-sm font-bold">
                Get alerts
              </a>
            </div>
          </div>
          <div className="mt-8 flex flex-wrap gap-x-10 gap-y-4">
            <Stat value={jobs.length} label="open roles in India" />
            <Stat value={newThisWeek} label="found this week" />
            <Stat value={fresherCount} label="fresher-friendly" />
            {company.lastFundingRound && (
              <Stat
                value={`${company.lastFundingRound}${company.lastFundingAmountUsd ? ` · ${usd(company.lastFundingAmountUsd)}` : ""}`}
                label={company.lastFundingAt ? `raised ${new Date(company.lastFundingAt).toLocaleDateString("en-IN", { month: "short", year: "numeric" })}` : "latest funding"}
              />
            )}
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        {funding.length > 0 && (
          <section className="mt-8 rounded-2xl border border-line bg-surface p-5 text-sm" aria-labelledby="funding-h">
            <h2 id="funding-h" className="font-mono text-[11px] font-bold uppercase tracking-widest text-muted">Funding history</h2>
            <ul className="mt-3 divide-y divide-line">
              {funding.map((f) => (
                <li key={f.id} className="flex flex-wrap gap-x-3 py-2">
                  <span className="font-semibold">{f.round ?? "Funding"}</span>
                  {f.amountUsd ? <span className="font-mono">{usd(f.amountUsd)}</span> : null}
                  {f.announcedAt ? <span className="text-muted">{new Date(f.announcedAt).toLocaleDateString("en-IN")}</span> : null}
                  {f.investors.length ? <span className="text-muted">· {f.investors.slice(0, 4).join(", ")}</span> : null}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="mt-10" aria-labelledby="tech-h">
          <h2 id="tech-h" className="font-display text-2xl font-extrabold tracking-tight">
            Tech &amp; semi-tech roles <span className="font-mono text-lg text-muted">{tech.length}</span>
          </h2>
          <div className="mt-5 grid gap-3">
            {tech.length ? (
              tech.map((j) => <JobCard key={j.id} job={j} headingLevel={3} />)
            ) : (
              <p className="rounded-2xl border border-dashed border-line-strong p-8 text-center text-sm text-muted">No open tech roles right now. We check {company.name} every few hours.</p>
            )}
          </div>
        </section>
        {other.length > 0 && (
          <section className="mt-12" aria-labelledby="other-h">
            <h2 id="other-h" className="font-display text-2xl font-extrabold tracking-tight">
              Other roles <span className="font-mono text-lg text-muted">{other.length}</span>
            </h2>
            <div className="mt-5 grid gap-3">
              {other.map((j) => (
                <JobCard key={j.id} job={j} headingLevel={3} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
