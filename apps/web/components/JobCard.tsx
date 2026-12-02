import Link from "next/link";
import { COMPANY_TYPE_LABEL, experienceLabel, formatSalaryInr, freshnessDate, locationLabel, timeAgo, withUtm } from "@job95/core";
import type { JobListItem } from "@/lib/queries";
import { ArrowUpRight, CapIcon, PinIcon, WalletIcon } from "./Icons";

type Tone = "lime" | "coral" | "orange" | "sky" | "violet" | "plain";

export function Badge({ children, tone = "plain", className = "" }: { children: React.ReactNode; tone?: Tone; className?: string }) {
  const tones: Record<Tone, string> = {
    lime: "bg-lime-soft text-ink",
    coral: "bg-coral-soft text-coral-ink",
    orange: "bg-orange-soft text-orange-ink",
    sky: "bg-sky-soft text-sky-ink",
    violet: "bg-violet-soft text-violet-ink",
    plain: "bg-surface-2 text-ink-soft",
  };
  return <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold ${tones[tone]} ${className}`}>{children}</span>;
}

/** Company mark: favicon on a white tile, or a monogram in a colour derived from the name. */
export function CompanyLogo({ name, logoUrl, size = 44 }: { name: string; logoUrl: string | null; size?: number }) {
  if (!logoUrl) {
    const hue = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
    return (
      <span
        className="grid shrink-0 place-items-center rounded-xl font-display text-lg font-bold text-white"
        style={{ width: size, height: size, background: `hsl(${hue} 45% 38%)` }}
        aria-hidden
      >
        {name.slice(0, 1)}
      </span>
    );
  }
  return (
    <span className="grid shrink-0 place-items-center rounded-xl border border-line bg-white" style={{ width: size, height: size }}>
      {/* Favicons are tiny and CDN-cached; a plain <img> avoids image-optimizer cost. */}
      <img src={logoUrl} alt="" width={size - 16} height={size - 16} loading="lazy" decoding="async" className="object-contain" />
    </span>
  );
}

/** Mono "age" pill. Colour encodes freshness: lime < 6h, soft lime < 24h, neutral after. */
export function AgePill({ job, now = new Date(), size = "sm" }: { job: Pick<JobListItem, "firstSeenAt" | "postedAt">; now?: Date; size?: "sm" | "lg" }) {
  const d = freshnessDate(job);
  const hours = (now.getTime() - d.getTime()) / 3_600_000;
  const tone = hours < 6 ? "bg-lime text-lime-ink" : hours < 24 ? "bg-lime-soft text-ink" : "bg-surface-2 text-muted";
  const pad = size === "lg" ? "px-3 py-1 text-sm" : "px-2 py-0.5 text-[11px]";
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-mono font-bold ${tone} ${pad}`} title={`Posted ${d.toLocaleString("en-IN")}`}>
      {hours < 24 && <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />}
      {timeAgo(d, now)}
    </span>
  );
}

/** Kept for pages that still import it. */
export const FreshBadge = AgePill;

export function JobCard({ job, headingLevel = 2 }: { job: JobListItem; headingLevel?: 2 | 3 }) {
  const exp = experienceLabel(job);
  const salary = formatSalaryInr(job.salaryMinInr, job.salaryMaxInr);
  const type = COMPANY_TYPE_LABEL[job.companyType];
  const H = headingLevel === 3 ? "h3" : "h2";
  return (
    <article className="group relative rounded-2xl border border-line bg-surface p-4 transition duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-soft sm:px-5">
      <div className="flex gap-4">
        <CompanyLogo name={job.companyName} logoUrl={job.logoUrl} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm">
            <Link href={`/companies/${job.companySlug}`} className="relative z-10 font-semibold text-ink-soft hover:underline">
              {job.companyName}
            </Link>
            {type && <span className="text-muted"> · {type}</span>}
          </p>
          <H className="mt-0.5 font-display text-[17px] font-bold leading-snug tracking-tight sm:text-lg">
            <Link href={`/jobs/${job.slug}`} className="after:absolute after:inset-0 after:rounded-2xl group-hover:underline group-hover:decoration-lime group-hover:decoration-2 group-hover:underline-offset-4">
              {job.title}
            </Link>
          </H>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <PinIcon /> {locationLabel(job)}
            </span>
            {exp && (
              <span className="inline-flex items-center gap-1.5">
                <CapIcon /> {exp}
              </span>
            )}
            {salary && (
              <span className="inline-flex items-center gap-1.5 font-medium text-ink-soft">
                <WalletIcon /> {salary}
              </span>
            )}
            {(job.isFresherFriendly || job.isRemote || job.isHot || job.isYc) && (
              <span className="flex flex-wrap gap-1.5">
                {job.isFresherFriendly && <Badge tone="violet">Fresher-friendly</Badge>}
                {job.isRemote && <Badge tone="sky">Remote</Badge>}
                {job.isHot && <Badge tone="coral">Recently funded</Badge>}
                {job.isYc && <Badge tone="orange">Y Combinator</Badge>}
              </span>
            )}
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end justify-between gap-3">
          <AgePill job={job} />
          <a
            href={withUtm(job.applyUrl)}
            target="_blank"
            rel="noopener nofollow"
            className="relative z-10 hidden items-center gap-1 rounded-full bg-btn px-4 py-1.5 text-sm font-semibold text-btn-ink transition hover:opacity-90 sm:inline-flex"
            aria-label={`Apply for ${job.title} at ${job.companyName} (opens company site)`}
          >
            Apply <ArrowUpRight />
          </a>
        </div>
      </div>
    </article>
  );
}
