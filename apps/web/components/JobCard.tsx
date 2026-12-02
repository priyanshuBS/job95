import Link from "next/link";
import { COMPANY_TYPE_LABEL, experienceLabel, formatSalaryInr, freshnessDate, locationLabel, timeAgo, withUtm } from "@job95/core";
import type { JobListItem } from "@/lib/queries";

export function Badge({ children, tone = "slate" }: { children: React.ReactNode; tone?: "green" | "amber" | "orange" | "blue" | "violet" | "slate" }) {
  const tones = {
    green: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 ring-emerald-500/30",
    amber: "bg-amber-500/10 text-amber-700 dark:text-amber-300 ring-amber-500/30",
    orange: "bg-orange-500/10 text-orange-700 dark:text-orange-300 ring-orange-500/30",
    blue: "bg-sky-500/10 text-sky-700 dark:text-sky-300 ring-sky-500/30",
    violet: "bg-violet-500/10 text-violet-700 dark:text-violet-300 ring-violet-500/30",
    slate: "bg-slate-500/10 text-slate-600 dark:text-slate-300 ring-slate-500/30",
  } as const;
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${tones[tone]}`}>{children}</span>;
}

export function CompanyLogo({ name, logoUrl, size = 40 }: { name: string; logoUrl: string | null; size?: number }) {
  if (!logoUrl)
    return (
      <span className="grid shrink-0 place-items-center rounded-lg bg-slate-500/10 font-bold muted" style={{ width: size, height: size }} aria-hidden>
        {name.slice(0, 1)}
      </span>
    );
  // Plain <img>: favicons are tiny and already cached by the CDN; avoids image-optimizer cost.
  return <img src={logoUrl} alt="" width={size} height={size} loading="lazy" className="shrink-0 rounded-lg bg-white object-contain p-1 ring-1 ring-slate-500/15" />;
}

export function FreshBadge({ job, now = new Date() }: { job: Pick<JobListItem, "firstSeenAt" | "postedAt">; now?: Date }) {
  const d = freshnessDate(job);
  const hours = (now.getTime() - d.getTime()) / 3_600_000;
  const label = `Posted ${timeAgo(d, now)}`;
  return hours <= 24 ? <Badge tone="green">🟢 {label}</Badge> : <Badge>{label}</Badge>;
}

/** `headingLevel`: 2 in top-level lists (under the page h1), 3 inside a titled section. */
export function JobCard({ job, headingLevel = 2 }: { job: JobListItem; headingLevel?: 2 | 3 }) {
  const exp = experienceLabel(job);
  const salary = formatSalaryInr(job.salaryMinInr, job.salaryMaxInr);
  const type = COMPANY_TYPE_LABEL[job.companyType];
  const H = headingLevel === 3 ? "h3" : "h2";
  return (
    <article className="card group relative flex gap-4 rounded-xl p-4 transition hover:shadow-md">
      <CompanyLogo name={job.companyName} logoUrl={job.logoUrl} />
      <div className="min-w-0 flex-1">
        <H className="text-base font-semibold leading-snug">
          <Link href={`/jobs/${job.slug}`} className="after:absolute after:inset-0 hover:underline">
            {job.title}
          </Link>
        </H>
        <p className="mt-0.5 text-sm">
          <Link href={`/companies/${job.companySlug}`} className="relative z-10 font-medium hover:underline">
            {job.companyName}
          </Link>
          {type && <span className="muted"> · {type}</span>}
        </p>
        <p className="muted mt-1 text-sm">
          📍 {locationLabel(job)}
          {exp && <> · 🎓 {exp}</>}
          {salary && <> · 💰 {salary}</>}
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <FreshBadge job={job} />
          {job.isYc && <Badge tone="orange">YC</Badge>}
          {job.isHot && <Badge tone="amber">🔥 Funded</Badge>}
          {job.isRemote && <Badge tone="blue">Remote</Badge>}
          {job.isFresherFriendly && <Badge tone="violet">Fresher-friendly</Badge>}
        </div>
      </div>
      <div className="relative z-10 hidden shrink-0 self-center sm:block">
        <a
          href={withUtm(job.applyUrl)}
          target="_blank"
          rel="noopener nofollow"
          className="rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800"
        >
          Apply
        </a>
      </div>
    </article>
  );
}
