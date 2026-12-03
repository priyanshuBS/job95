import Link from "next/link";
import {
  COMPANY_TYPE_LABEL,
  EMPLOYMENT_LABEL,
  WORKPLACE_LABEL,
  experienceLabel,
  formatSalaryInr,
  freshnessDate,
  locationLabel,
  timeAgo,
  withUtm,
} from "@job95/core";
import type { JobListItem } from "@/lib/queries";
import { ArrowUpRight, BriefcaseIcon, CapIcon, FlameIcon, PinIcon, WalletIcon } from "./Icons";

type Tone = "fresh" | "hot" | "amber" | "sky" | "violet" | "primary" | "plain";

export function Badge({ children, tone = "plain", className = "" }: { children: React.ReactNode; tone?: Tone; className?: string }) {
  const tones: Record<Tone, string> = {
    fresh: "bg-fresh-soft text-fresh-text",
    hot: "bg-hot-soft text-hot-text",
    amber: "bg-amber-soft text-amber-text",
    sky: "bg-sky-soft text-sky-text",
    violet: "bg-violet-soft text-violet-text",
    primary: "bg-primary-soft text-primary-text",
    plain: "bg-surface-2 text-fg-soft",
  };
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-[11.5px] font-semibold ${tones[tone]} ${className}`}>{children}</span>;
}

/** Company mark: favicon on a white tile, or a monogram in a colour derived from the name. */
export function CompanyLogo({ name, logoUrl, size = 48 }: { name: string; logoUrl: string | null; size?: number }) {
  if (!logoUrl) {
    const hue = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
    return (
      <span
        className="grid shrink-0 place-items-center rounded-2xl font-display font-bold text-white"
        style={{ width: size, height: size, fontSize: size * 0.42, background: `linear-gradient(135deg, hsl(${hue} 70% 55%), hsl(${(hue + 40) % 360} 70% 42%))` }}
        aria-hidden
      >
        {name.slice(0, 1)}
      </span>
    );
  }
  return (
    <span className="grid shrink-0 place-items-center rounded-2xl border border-line bg-white shadow-card" style={{ width: size, height: size }}>
      {/* Favicons are tiny and CDN-cached; a plain <img> avoids image-optimizer cost. */}
      <img src={logoUrl} alt="" width={Math.round(size * 0.58)} height={Math.round(size * 0.58)} loading="lazy" decoding="async" className="object-contain" />
    </span>
  );
}

/** Freshness pill. Neon < 6h, soft < 24h, neutral after. */
export function AgePill({ job, now = new Date(), size = "sm" }: { job: Pick<JobListItem, "firstSeenAt" | "postedAt">; now?: Date; size?: "sm" | "lg" }) {
  const d = freshnessDate(job);
  const hours = (now.getTime() - d.getTime()) / 3_600_000;
  const tone = hours < 6 ? "bg-fresh text-fresh-ink" : hours < 24 ? "bg-fresh-soft text-fresh-text" : "bg-surface-2 text-muted";
  const pad = size === "lg" ? "px-3 py-1 text-[13px]" : "px-2.5 py-1 text-[11px]";
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-mono font-bold ${tone} ${pad}`} title={`Posted ${d.toLocaleString("en-IN")}`}>
      {hours < 24 && <span className={`h-1.5 w-1.5 rounded-full bg-current ${hours < 6 ? "live-dot" : ""}`} aria-hidden />}
      {timeAgo(d, now)}
    </span>
  );
}

function Fact({ icon, children, strong }: { icon: React.ReactNode; children: React.ReactNode; strong?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap ${strong ? "font-semibold text-fg" : ""}`}>
      <span className="text-muted">{icon}</span>
      {children}
    </span>
  );
}

/**
 * Job card: company line, title, key facts, 2-line summary, skills, actions.
 * `headingLevel`: 2 in top-level lists, 3 inside a titled section.
 */
export function JobCard({ job, headingLevel = 2 }: { job: JobListItem; headingLevel?: 2 | 3 }) {
  const exp = experienceLabel(job);
  const salary = formatSalaryInr(job.salaryMinInr, job.salaryMaxInr);
  const type = COMPANY_TYPE_LABEL[job.companyType];
  const work = job.workplaceType ? WORKPLACE_LABEL[job.workplaceType] : null;
  const loc = locationLabel(job);
  const locText = work && !(work === "Remote" && /Remote/.test(loc)) ? `${loc} · ${work}` : loc;
  const emp = job.employmentType ? EMPLOYMENT_LABEL[job.employmentType] : null;
  const skills = job.skills ?? [];
  const H = headingLevel === 3 ? "h3" : "h2";

  return (
    <article className="group relative rounded-3xl border border-line bg-surface p-4 shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-glow sm:p-5">
      <div className="flex gap-4">
        <CompanyLogo name={job.companyName} logoUrl={job.logoUrl} />

        <div className="min-w-0 flex-1">
          {/* Company line */}
          <div className="flex items-start justify-between gap-3">
            <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
              <Link href={`/companies/${job.companySlug}`} className="relative z-10 truncate font-semibold text-fg-soft hover:text-primary-text">
                {job.companyName}
              </Link>
              {type && <span className="text-muted">· {type}</span>}
              {job.isYc && <Badge tone="amber">YC{job.ycBatch ? ` ${job.ycBatch}` : ""}</Badge>}
              {job.isHot && (
                <Badge tone="hot">
                  <FlameIcon className="h-3 w-3" /> Funded
                </Badge>
              )}
            </p>
            <AgePill job={job} />
          </div>

          {/* Title */}
          <H className="mt-1 font-display text-[17px] font-semibold leading-snug tracking-tight sm:text-[19px]">
            <Link href={`/jobs/${job.slug}`} className="after:absolute after:inset-0 after:rounded-3xl group-hover:text-primary-text">
              {job.title}
            </Link>
          </H>

          {/* Key facts */}
          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-fg-soft">
            <Fact icon={<PinIcon />}>{locText}</Fact>
            {exp && <Fact icon={<CapIcon />}>{exp}</Fact>}
            {emp && <Fact icon={<BriefcaseIcon />}>{emp}</Fact>}
            {salary && (
              <Fact icon={<WalletIcon />} strong>
                {salary}
              </Fact>
            )}
          </div>

          {/* Summary */}
          {job.snippet && <p className="mt-2.5 line-clamp-2 text-[13.5px] leading-relaxed text-muted">{job.snippet}</p>}

          {/* Skills + actions */}
          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {job.isFresherFriendly && <Badge tone="fresh">🌱 Fresher-friendly</Badge>}
              {job.isRemote && !job.isFresherFriendly && <Badge tone="sky">Remote</Badge>}
              {skills.slice(0, 4).map((s) => (
                <span key={s} className="rounded-md border border-line px-2 py-0.5 text-[11.5px] font-medium text-fg-soft">
                  {s}
                </span>
              ))}
              {skills.length > 4 && <span className="text-[11.5px] font-medium text-muted">+{skills.length - 4}</span>}
            </div>
            <div className="relative z-10 flex items-center gap-2">
              <Link href={`/jobs/${job.slug}`} className="hidden rounded-full px-3 py-1.5 text-[13px] font-semibold text-fg-soft hover:text-fg sm:inline-flex">
                Details
              </Link>
              <a
                href={withUtm(job.applyUrl)}
                target="_blank"
                rel="noopener nofollow"
                className="btn-primary inline-flex items-center gap-1 rounded-full px-4 py-1.5 text-[13px] font-bold transition"
                aria-label={`Apply for ${job.title} at ${job.companyName} (opens company site)`}
              >
                Apply <ArrowUpRight />
              </a>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
