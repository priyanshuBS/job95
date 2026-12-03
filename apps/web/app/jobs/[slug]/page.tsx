import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CITIES, COMPANY_TYPE_LABEL, ROLE_FAMILY_LABELS, experienceLabel, formatSalaryInr, freshnessDate, locationLabel, timeAgo, withUtm, type RoleFamily } from "@job95/core";
import { ArrowUpRight, BellIcon, BuildingIcon, CapIcon, ClockIcon, PinIcon, ShieldIcon, WalletIcon } from "@/components/Icons";
import { AgePill, Badge, CompanyLogo, JobCard } from "@/components/JobCard";
import { CopyShare, SaveButton } from "@/components/Saved";
import { getJob, similarJobs, type JobDetail } from "@/lib/queries";
import { safeExternalUrl, siteUrl, telegramBotUrl } from "@/lib/site";

export const revalidate = 600;
export function generateStaticParams() {
  return []; // rendered on first request, then cached (ISR)
}

type Props = { params: Promise<{ slug: string }> };

const DAY = 86_400_000;

function validThrough(job: JobDetail): Date {
  if (job.status === "closed") return job.closedAt ?? job.lastSeenAt;
  return new Date(job.lastSeenAt.getTime() + 30 * DAY);
}

function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function jobPostingJsonLd(job: JobDetail) {
  const description = job.descriptionText
    ? job.descriptionText
        .split(/\n{2,}/)
        .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
        .join("")
    : `<p>${escapeHtml(job.title)} at ${escapeHtml(job.companyName)}.</p>`;
  const ld: Record<string, unknown> = {
    "@context": "https://schema.org/",
    "@type": "JobPosting",
    title: job.title,
    description,
    datePosted: freshnessDate(job).toISOString(),
    validThrough: validThrough(job).toISOString(),
    hiringOrganization: {
      "@type": "Organization",
      name: job.companyName,
      ...(job.companyDomain ? { sameAs: `https://${job.companyDomain}` } : {}),
      ...(job.logoUrl ? { logo: job.logoUrl } : {}),
    },
    identifier: { "@type": "PropertyValue", name: job.companyName, value: String(job.id) },
    directApply: false,
    url: `${siteUrl()}/jobs/${job.slug}`,
  };
  if (job.employmentType && job.employmentType !== "OTHER") ld.employmentType = job.employmentType;
  if (job.cityNormalized.length) {
    ld.jobLocation = job.cityNormalized.map((c) => ({
      "@type": "Place",
      address: { "@type": "PostalAddress", addressLocality: CITIES[c] ?? c, addressCountry: "IN" },
    }));
  }
  if (job.isRemote) {
    ld.jobLocationType = "TELECOMMUTE";
    ld.applicantLocationRequirements = { "@type": "Country", name: "India" };
  }
  if (!job.cityNormalized.length && !job.isRemote) {
    ld.jobLocation = { "@type": "Place", address: { "@type": "PostalAddress", addressCountry: "IN" } };
  }
  if (job.salaryMinInr) {
    ld.baseSalary = {
      "@type": "MonetaryAmount",
      currency: "INR",
      value: { "@type": "QuantitativeValue", minValue: job.salaryMinInr, maxValue: job.salaryMaxInr ?? job.salaryMinInr, unitText: "YEAR" },
    };
  }
  if (job.experienceMin !== null) {
    ld.experienceRequirements = { "@type": "OccupationalExperienceRequirements", monthsOfExperience: job.experienceMin * 12 };
  }
  // Escape "<" so the JSON can't close the <script> tag.
  return JSON.stringify(ld).replace(/</g, "\\u003c");
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const job = await getJob((await params).slug);
  if (!job) return { title: "Job not found" };
  const loc = locationLabel(job);
  const desc = `${job.title} at ${job.companyName} (${loc}). ${experienceLabel(job) ?? ""} Apply on the official ${job.companyName} careers page.`
    .replace(/\s+/g, " ")
    .trim();
  return {
    title: `${job.title} at ${job.companyName}, ${loc}`,
    description: desc.slice(0, 160),
    alternates: { canonical: `/jobs/${job.slug}` },
    robots: job.status === "closed" ? { index: false, follow: true } : undefined,
    openGraph: { title: `${job.title} · ${job.companyName}`, description: desc.slice(0, 200), type: "article" },
  };
}

/** Freshness meter: full at 0h, empty at 7 days. */
function FreshnessMeter({ date }: { date: Date }) {
  const hours = (Date.now() - date.getTime()) / 3_600_000;
  const pct = Math.max(4, Math.round(100 - (hours / 168) * 100));
  const label = hours < 6 ? "Very fresh, apply now" : hours < 24 ? "Fresh, posted today" : hours < 72 ? "Still early" : hours < 168 ? "Getting busy" : "Older posting";
  return (
    <div>
      <div className="flex items-center justify-between text-xs">
        <span className="tabular-nums font-bold tracking-wider text-muted">Freshness</span>
        <span className="font-semibold text-fg-soft">{label}</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Freshness">
        <div className="h-full rounded-full bg-fresh" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function Fact({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-[20px] border border-line bg-surface p-3.5">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-muted">
        {icon} {label}
      </p>
      <p className="mt-1.5 text-sm font-semibold">{value}</p>
    </div>
  );
}

export default async function JobPage({ params }: Props) {
  const job = await getJob((await params).slug);
  if (!job) notFound();
  const similar = await similarJobs(job);
  const exp = experienceLabel(job);
  const salary = formatSalaryInr(job.salaryMinInr, job.salaryMaxInr);
  const closed = job.status === "closed";
  const family = ROLE_FAMILY_LABELS[job.roleFamily as RoleFamily];
  const fresherStart = job.isFresherFriendly ? "fresher" : undefined;
  const fresh = freshnessDate(job);
  const apply = safeExternalUrl(withUtm(job.applyUrl), `/jobs/${job.slug}`);

  return (
    <article className="pb-24 lg:pb-0">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jobPostingJsonLd(job) }} />

      <header className="border-b border-line">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 pb-8 pt-8">
          <nav className="tabular-nums text-xs text-muted" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-fg">Jobs</Link> <span aria-hidden>/</span>{" "}
            <Link href={`/companies/${job.companySlug}`} className="hover:text-fg">{job.companyName}</Link>
          </nav>

          {closed && (
            <div role="status" className="mt-5 rounded-2xl border border-hot-text/40 bg-hot-soft p-4 text-sm text-hot-text">
              <p className="font-bold">This job is closed.</p>
              <p className="mt-1">
                It&apos;s no longer on {job.companyName}&apos;s careers page.{" "}
                <Link href={`/companies/${job.companySlug}`} className="font-semibold underline">See open roles at {job.companyName}</Link> or{" "}
                <a href={telegramBotUrl(fresherStart)} className="font-semibold underline" target="_blank" rel="noopener noreferrer">get alerts for similar jobs</a>.
              </p>
            </div>
          )}

          <div className="mt-6 flex items-center gap-3">
            <CompanyLogo name={job.companyName} logoUrl={job.logoUrl} size={52} />
            <div>
              <Link href={`/companies/${job.companySlug}`} className="font-semibold hover:underline">{job.companyName}</Link>
              <p className="text-sm text-muted">
                {[COMPANY_TYPE_LABEL[job.companyType], job.ycBatch ? `YC ${job.ycBatch}` : null, job.lastFundingRound].filter(Boolean).join(" · ") || "Company"}
              </p>
            </div>
          </div>
          <h1 className="mt-5 max-w-4xl text-3xl font-bold leading-[1.05] tracking-tight sm:text-5xl">{job.title}</h1>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <AgePill job={job} size="lg" />
            {job.isFresherFriendly && <Badge tone="violet">Fresher-friendly</Badge>}
            {job.isRemote && <Badge tone="sky">Remote</Badge>}
            {job.isHot && <Badge tone="hot">Recently funded</Badge>}
            {job.isYc && <Badge tone="accent">Y Combinator</Badge>}
            {job.employmentType === "INTERN" && <Badge>Internship</Badge>}
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-8 px-4 pt-8 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-6">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Fact icon={<PinIcon className="h-3 w-3" />} label="Location" value={locationLabel(job)} />
            <Fact icon={<CapIcon className="h-3 w-3" />} label="Experience" value={exp ?? "Not specified"} />
            <Fact icon={<BuildingIcon className="h-3 w-3" />} label="Role" value={family ?? "Other"} />
            <Fact icon={<WalletIcon className="h-3 w-3" />} label="Salary" value={salary ?? "Not disclosed"} />
          </div>

          {job.skills.length > 0 && (
            <section aria-labelledby="skills-h">
              <h2 id="skills-h" className="text-sm font-bold text-fg-soft">Skills mentioned</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {job.skills.map((s) => (
                  <Link
                    key={s}
                    href={`/?q=${encodeURIComponent(s)}`}
                    className="rounded-lg border border-line bg-surface px-2.5 py-1 text-sm font-medium transition hover:border-accent"
                  >
                    {s}
                  </Link>
                ))}
              </div>
            </section>
          )}

          <section className="rounded-2xl border border-line bg-surface p-5 sm:p-7" aria-labelledby="about-h">
            <h2 id="about-h" className="text-xl font-bold">About the role</h2>
            {job.snippet && (
              <div className="mt-4 rounded-2xl border border-accent/40 bg-accent-soft p-4">
                <p className="text-sm font-bold text-fg-soft">In short</p>
                <p className="mt-1.5 text-[15px] font-medium leading-relaxed text-fg">{job.snippet}</p>
              </div>
            )}
            {job.descriptionText ? (
              <div className="prose-job mt-4 text-[15px]">{tidyDescription(job.descriptionText)}</div>
            ) : (
              <div className="mt-4 rounded-xl bg-surface-2 p-5 text-sm text-fg-soft">
                <p>{job.companyName} publishes the full description only on its own careers page.</p>
                {!closed && (
                  <a href={apply} data-track="apply" data-slug={job.slug} target="_blank" rel="noopener noreferrer nofollow" className="mt-3 inline-flex items-center gap-1 font-semibold text-fg underline underline-offset-4">
                    Read it on {job.companyName}&apos;s site <ArrowUpRight />
                  </a>
                )}
              </div>
            )}
            <p className="mt-8 flex items-start gap-2 border-t border-line pt-4 text-sm text-muted">
              <ShieldIcon className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                From {job.companyName}&apos;s official careers page. The description may be shortened here.
                {!closed && (
                  <>
                    {" "}
                    <a href={apply} data-track="apply" data-slug={job.slug} target="_blank" rel="noopener noreferrer nofollow" className="font-semibold text-fg underline underline-offset-4">
                      Read the full posting
                    </a>
                    .
                  </>
                )}
              </span>
            </p>
          </section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          {!closed && (
            <div className="rounded-2xl border border-line bg-surface p-5 shadow-soft">
              <FreshnessMeter date={fresh} />
              <p className="mt-4 flex items-center gap-2 text-sm text-muted">
                <ClockIcon className="h-4 w-4 shrink-0" /> Posted {timeAgo(fresh)} on the company site.
              </p>
              <a
                href={apply} data-track="apply" data-slug={job.slug}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl btn-primary px-5 py-3.5 font-bold transition hover:opacity-90"
              >
                Apply on {job.companyName} <ArrowUpRight className="h-4 w-4" />
              </a>
              <p className="mt-3 text-center text-xs text-muted">Opens the official careers page · Free, always</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2 border-t border-line pt-4">
                <SaveButton slug={job.slug} title={job.title} variant="full" />
                <a
                  data-track="share"
                  data-slug={job.slug}
                  href={`https://wa.me/?text=${encodeURIComponent(`${job.title} at ${job.companyName}: ${siteUrl()}/jobs/${job.slug}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full border border-line-strong px-4 py-2.5 text-sm font-bold transition hover:border-accent"
                >
                  WhatsApp
                </a>
                <CopyShare url={`${siteUrl()}/jobs/${job.slug}`} title={`${job.title} at ${job.companyName}`} />
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-line bg-elevated p-5 text-fg">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-fresh text-fresh-ink">
                <BellIcon className="h-4 w-4" />
              </span>
              <p className="font-bold">Jobs like this, on Telegram</p>
            </div>
            <p className="mt-2 text-sm text-muted">Pick your role, experience and city once. We ping you when a match goes live.</p>
            <a href={telegramBotUrl(fresherStart)} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex rounded-full bg-fresh px-4 py-2 text-sm font-bold text-fresh-ink">
              Start @Job95AlertsBot
            </a>
          </div>

          <div className="rounded-2xl border border-line bg-surface p-5 text-sm">
            <p className="text-sm font-bold text-fg-soft">Company</p>
            <p className="mt-2 text-lg font-bold">{job.companyName}</p>
            <ul className="mt-2 space-y-1 text-muted">
              {COMPANY_TYPE_LABEL[job.companyType] && <li>{COMPANY_TYPE_LABEL[job.companyType]} company</li>}
              {job.ycBatch && <li>Y Combinator {job.ycBatch}</li>}
              {job.lastFundingRound && <li>Latest funding: {job.lastFundingRound}</li>}
              {job.companyDomain && (
                <li>
                  <a href={`https://${job.companyDomain}`} target="_blank" rel="noopener noreferrer nofollow" className="underline underline-offset-4 hover:text-fg">
                    {job.companyDomain}
                  </a>
                </li>
              )}
            </ul>
            <Link href={`/companies/${job.companySlug}`} className="mt-4 inline-block font-semibold underline decoration-primary decoration-2 underline-offset-4">
              All jobs at {job.companyName} →
            </Link>
          </div>
        </aside>
      </div>

      {similar.length > 0 && (
        <section className="mx-auto mt-14 max-w-7xl px-4 sm:px-6" aria-labelledby="similar-h">
          <h2 id="similar-h" className="text-2xl font-bold tracking-tight">Similar fresh jobs</h2>
          <div className="mt-5 grid gap-3">
            {similar.map((j) => (
              <JobCard key={j.id} job={j} headingLevel={3} />
            ))}
          </div>
        </section>
      )}

      {/* Mobile: apply bar always within thumb reach */}
      {!closed && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg p-3 lg:hidden">
          <div className="mx-auto flex max-w-7xl items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">{job.title}</p>
              <p className="truncate text-xs text-muted">
                {job.companyName} · posted {timeAgo(fresh)}
              </p>
            </div>
            <a href={apply} data-track="apply" data-slug={job.slug} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex shrink-0 items-center gap-1 rounded-full btn-primary px-5 py-2.5 text-sm font-bold">
              Apply <ArrowUpRight />
            </a>
          </div>
        </div>
      )}
    </article>
  );
}

/** Employer text often has runs of empty lines; keep at most one blank line between paragraphs. */
function tidyDescription(text: string): string {
  return text
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
