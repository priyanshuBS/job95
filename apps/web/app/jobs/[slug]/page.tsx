import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CITIES, COMPANY_TYPE_LABEL, ROLE_FAMILY_LABELS, experienceLabel, formatSalaryInr, freshnessDate, locationLabel, withUtm, type RoleFamily } from "@job95/core";
import { Badge, CompanyLogo, FreshBadge, JobCard } from "@/components/JobCard";
import { getJob, similarJobs, type JobDetail } from "@/lib/queries";
import { siteUrl, telegramBotUrl } from "@/lib/site";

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
    openGraph: { title: `${job.title} — ${job.companyName}`, description: desc.slice(0, 200), type: "article" },
  };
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

  return (
    <article>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jobPostingJsonLd(job) }} />

      <nav className="muted text-sm" aria-label="Breadcrumb">
        <Link href="/" className="hover:underline">Jobs</Link> ›{" "}
        <Link href={`/companies/${job.companySlug}`} className="hover:underline">{job.companyName}</Link>
      </nav>

      {closed && (
        <div role="status" className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
          <p className="font-semibold">This job is closed.</p>
          <p className="mt-1">
            It no longer appears on {job.companyName}&apos;s careers page.{" "}
            <Link href={`/companies/${job.companySlug}`} className="underline">See open roles at {job.companyName}</Link> or{" "}
            <a href={telegramBotUrl(fresherStart)} className="underline" target="_blank" rel="noopener">get alerts for similar jobs</a>.
          </p>
        </div>
      )}

      <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0">
          <header className="card rounded-xl p-5">
            <div className="flex gap-4">
              <CompanyLogo name={job.companyName} logoUrl={job.logoUrl} size={56} />
              <div className="min-w-0">
                <h1 className="text-2xl font-extrabold leading-tight">{job.title}</h1>
                <p className="mt-1">
                  <Link href={`/companies/${job.companySlug}`} className="font-semibold hover:underline">{job.companyName}</Link>
                  {COMPANY_TYPE_LABEL[job.companyType] && <span className="muted"> · {COMPANY_TYPE_LABEL[job.companyType]}</span>}
                </p>
              </div>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div><dt className="muted text-xs">Location</dt><dd className="font-medium">{locationLabel(job)}</dd></div>
              <div><dt className="muted text-xs">Experience</dt><dd className="font-medium">{exp ?? "Not specified"}</dd></div>
              <div><dt className="muted text-xs">Role</dt><dd className="font-medium">{family ?? "—"}</dd></div>
              <div><dt className="muted text-xs">Salary</dt><dd className="font-medium">{salary ?? "Not disclosed"}</dd></div>
            </dl>
            <div className="mt-4 flex flex-wrap gap-1.5">
              <FreshBadge job={job} />
              {job.isYc && <Badge tone="orange">YC{job.ycBatch ? ` ${job.ycBatch}` : ""}</Badge>}
              {job.isHot && <Badge tone="amber">🔥 Recently funded</Badge>}
              {job.isRemote && <Badge tone="blue">Remote</Badge>}
              {job.isFresherFriendly && <Badge tone="violet">Fresher-friendly</Badge>}
              {job.employmentType === "INTERN" && <Badge>Internship</Badge>}
            </div>
            {!closed && (
              <div className="mt-5 flex flex-wrap gap-3">
                <a href={withUtm(job.applyUrl)} target="_blank" rel="noopener nofollow" className="rounded-lg bg-brand-700 px-6 py-2.5 font-semibold text-white hover:bg-brand-800">
                  Apply on {job.companyName} ↗
                </a>
                <a href={telegramBotUrl(fresherStart)} target="_blank" rel="noopener" className="card rounded-lg px-4 py-2.5 text-sm font-semibold">
                  Get similar jobs on Telegram
                </a>
              </div>
            )}
          </header>

          <section className="card mt-4 rounded-xl p-5">
            <h2 className="text-lg font-bold">About the job</h2>
            {job.skills.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Skills">
                {job.skills.map((s) => (
                  <Badge key={s}>{s}</Badge>
                ))}
              </div>
            )}
            <div className="prose-job mt-4 text-[15px]">{job.descriptionText || "See the full description on the company's careers page."}</div>
            <p className="muted mt-6 text-sm">
              Source: {job.companyName}&apos;s official careers page.{" "}
              {!closed && (
                <a href={withUtm(job.applyUrl)} target="_blank" rel="noopener nofollow" className="underline">
                  Read the full description and apply ↗
                </a>
              )}
            </p>
          </section>
        </div>

        <aside className="space-y-4">
          <div className="card rounded-xl p-4 text-sm">
            <p className="font-bold">{job.companyName}</p>
            <ul className="muted mt-2 space-y-1">
              {COMPANY_TYPE_LABEL[job.companyType] && <li>Type: {COMPANY_TYPE_LABEL[job.companyType]}</li>}
              {job.ycBatch && <li>Y Combinator {job.ycBatch}</li>}
              {job.lastFundingRound && <li>Latest funding: {job.lastFundingRound}</li>}
              {job.companyDomain && (
                <li>
                  <a href={`https://${job.companyDomain}`} target="_blank" rel="noopener nofollow" className="underline">{job.companyDomain}</a>
                </li>
              )}
            </ul>
            <Link href={`/companies/${job.companySlug}`} className="mt-3 inline-block font-semibold text-brand-700 dark:text-emerald-400 hover:underline">
              All jobs at {job.companyName} →
            </Link>
          </div>
          <div className="rounded-xl bg-brand-700 p-4 text-sm text-white">
            <p className="font-bold">Don&apos;t miss the next one</p>
            <p className="mt-1 opacity-90">Get jobs like this on Telegram within hours of posting.</p>
            <a href={telegramBotUrl(fresherStart)} target="_blank" rel="noopener" className="mt-3 inline-block rounded-lg bg-white px-3 py-1.5 font-semibold text-brand-700">
              Start the bot
            </a>
          </div>
        </aside>
      </div>

      {similar.length > 0 && (
        <section className="mt-10">
          <h2 className="text-lg font-bold">Similar jobs</h2>
          <div className="mt-3 space-y-3">
            {similar.map((j) => (
              <JobCard key={j.id} job={j} headingLevel={3} />
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
