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
import { safeExternalUrl } from "@/lib/site";
import { ArrowUpRight, BriefcaseIcon, CapIcon, PinIcon, WalletIcon } from "./Icons";
import { SaveButton } from "./Saved";

type Tone = "fresh" | "hot" | "accent" | "sky" | "violet" | "primary" | "plain";

export function Badge({ children, tone = "plain", className = "" }: { children: React.ReactNode; tone?: Tone; className?: string }) {
  const tones: Record<Tone, string> = {
    fresh: "bg-fresh-soft text-fresh-text",
    hot: "bg-hot-soft text-hot-text",
    accent: "bg-accent-soft text-accent-text",
    sky: "bg-sky-soft text-sky-text",
    violet: "bg-violet-soft text-violet-text",
    primary: "bg-primary-soft text-primary-text",
    plain: "bg-surface-2 text-fg-soft",
  };
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${tones[tone]} ${className}`}>{children}</span>;
}

/** Company mark: favicon on a white tile, or a monogram in a colour derived from the name. */
export function CompanyLogo({ name, logoUrl, size = 46 }: { name: string; logoUrl: string | null; size?: number }) {
  const safe = logoUrl && /^https:\/\//.test(logoUrl) ? logoUrl : null;
  if (!safe) {
    const hue = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
    return (
      <span
        className="grid shrink-0 place-items-center rounded-xl font-bold text-white"
        style={{ width: size, height: size, fontSize: size * 0.42, background: `hsl(${hue} 55% 40%)` }}
        aria-hidden
      >
        {name.slice(0, 1)}
      </span>
    );
  }
  return (
    <span className="grid shrink-0 place-items-center rounded-xl border border-line bg-white" style={{ width: size, height: size }}>
      <img src={safe} alt="" width={Math.round(size * 0.56)} height={Math.round(size * 0.56)} loading="lazy" decoding="async" referrerPolicy="no-referrer" className="object-contain" />
    </span>
  );
}

/** Freshness pill: solid green < 6h, soft green < 24h, neutral after. */
export function AgePill({ job, now = new Date(), size = "sm" }: { job: Pick<JobListItem, "firstSeenAt" | "postedAt">; now?: Date; size?: "sm" | "lg" }) {
  const d = freshnessDate(job);
  const hours = (now.getTime() - d.getTime()) / 3_600_000;
  const tone = hours < 6 ? "bg-fresh text-fresh-ink" : hours < 24 ? "bg-fresh-soft text-fresh-text" : "bg-surface-2 text-muted";
  const pad = size === "lg" ? "px-3 py-1 text-[13px]" : "px-2.5 py-0.5 text-xs";
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-bold tabular-nums ${tone} ${pad}`} title={`Posted ${d.toLocaleString("en-IN")}`}>
      {hours < 24 && <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />}
      {timeAgo(d, now)}
    </span>
  );
}

function Fact({ icon, children, strong }: { icon: React.ReactNode; children: React.ReactNode; strong?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap ${strong ? "font-bold text-fg" : ""}`}>
      <span className="text-muted">{icon}</span>
      {children}
    </span>
  );
}

/** Job card: company line, title, key facts, 2-line summary, skills, actions. */
export function JobCard({ job, headingLevel = 2 }: { job: JobListItem; headingLevel?: 2 | 3 }) {
  const exp = experienceLabel(job);
  const salary = formatSalaryInr(job.salaryMinInr, job.salaryMaxInr);
  const type = COMPANY_TYPE_LABEL[job.companyType];
  const work = job.workplaceType ? WORKPLACE_LABEL[job.workplaceType] : null;
  const loc = locationLabel(job);
  const locText = work && !(work === "Remote" && /Remote/.test(loc)) ? `${loc} · ${work}` : loc;
  const emp = job.employmentType ? EMPLOYMENT_LABEL[job.employmentType] : null;
  const skills = job.skills ?? [];
  const apply = safeExternalUrl(withUtm(job.applyUrl), `/jobs/${job.slug}`);
  const H = headingLevel === 3 ? "h3" : "h2";

  return (
    <article className="group relative rounded-[20px] border border-line bg-surface p-4 shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-lift sm:p-5">
      {/* Company row: logo, name, age. The title below gets the full card width. */}
      <div className="flex items-center gap-3">
        <CompanyLogo name={job.companyName} logoUrl={job.logoUrl} size={40} />
        <p className="min-w-0 flex-1 text-sm leading-tight">
          <Link href={`/companies/${job.companySlug}`} className="relative z-10 block truncate font-bold text-fg-soft hover:text-accent-text">
            {job.companyName}
          </Link>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[13px] text-muted">
            {type || "Company"}
            {job.isHot && <Badge tone="hot">Recently funded</Badge>}
          </span>
        </p>
        <AgePill job={job} />
      </div>
      <div className="mt-3">
        <div className="min-w-0">
          <H className="text-[17px] font-bold leading-snug tracking-tight sm:text-lg">
            <Link href={`/jobs/${job.slug}`} className="after:absolute after:inset-0 after:rounded-2xl visited:text-muted group-hover:underline group-hover:decoration-accent group-hover:decoration-2 group-hover:underline-offset-4">
              {job.title}
            </Link>
          </H>

          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13.5px] text-fg-soft">
            <Fact icon={<PinIcon />}>{locText}</Fact>
            {exp && <Fact icon={<CapIcon />}>{exp}</Fact>}
            {emp && <Fact icon={<BriefcaseIcon />}>{emp}</Fact>}
            {salary && (
              <Fact icon={<WalletIcon />} strong>
                {salary}
              </Fact>
            )}
          </div>

          {job.snippet && <p className="mt-2.5 line-clamp-2 text-sm leading-relaxed text-muted">{job.snippet}</p>}

          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {job.isFresherFriendly && <Badge tone="fresh">Fresher-friendly</Badge>}
              {job.isRemote && <Badge tone="sky">Remote</Badge>}
              {skills.slice(0, 4).map((s) => (
                <Badge key={s} tone="accent">
                  {s}
                </Badge>
              ))}
              {skills.length > 4 && <span className="text-xs font-semibold text-muted">+{skills.length - 4} more</span>}
            </div>
            <div className="relative z-10 flex items-center gap-1">
              <SaveButton slug={job.slug} title={job.title} />
              <Link href={`/jobs/${job.slug}`} className="hidden rounded-full px-3 py-1.5 text-[13px] font-bold text-fg-soft hover:text-fg sm:inline-flex">
                View details
              </Link>
              <a
                href={apply}
                data-track="apply"
                data-slug={job.slug}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="btn-primary inline-flex items-center gap-1 rounded-full px-4 py-1.5 text-[13px] font-bold transition"
                aria-label={`Apply for ${job.title} at ${job.companyName} on the company website`}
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
