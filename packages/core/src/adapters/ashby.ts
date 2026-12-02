import { z } from "zod";
import { fetchJson } from "../http";
import type { AtsAdapter, RawJob, WorkplaceType } from "../types";

const Address = z
  .object({
    postalAddress: z
      .object({
        addressCountry: z.string().nullish(),
        addressLocality: z.string().nullish(),
        addressRegion: z.string().nullish(),
      })
      .nullish(),
  })
  .nullish();
type Address = z.infer<typeof Address>;

const AbJob = z.object({
  id: z.string(),
  title: z.string(),
  department: z.string().nullish(),
  team: z.string().nullish(),
  employmentType: z.string().nullish(),
  location: z.string().nullish(),
  secondaryLocations: z.array(z.object({ location: z.string().nullish(), address: Address })).nullish(),
  publishedAt: z.string().nullish(),
  isListed: z.boolean().nullish(),
  isRemote: z.boolean().nullish(),
  workplaceType: z.string().nullish(),
  address: Address,
  jobUrl: z.string(),
  applyUrl: z.string().nullish(),
  descriptionHtml: z.string().nullish(),
  descriptionPlain: z.string().nullish(),
  compensation: z
    .object({
      compensationTierSummary: z.string().nullish(),
      scrapeableCompensationSalarySummary: z.string().nullish(),
    })
    .nullish(),
});
const AbBoard = z.object({ jobs: z.array(AbJob) });

export const abJobsUrl = (slug: string) =>
  `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(slug)}?includeCompensation=true`;

function wt(s: string | null | undefined): WorkplaceType | null {
  const v = (s ?? "").toLowerCase().replace(/[^a-z]/g, "");
  if (v === "remote") return "remote";
  if (v === "hybrid") return "hybrid";
  if (v === "onsite") return "onsite";
  return null;
}

const COUNTRY_NAMES: Record<string, string> = { india: "IN", "united states": "US", usa: "US" };

function addrToLoc(a: Address): { label: string | null; country: string | null } {
  const p = a?.postalAddress;
  if (!p) return { label: null, country: null };
  const label = [p.addressLocality, p.addressRegion, p.addressCountry].filter(Boolean).join(", ") || null;
  const c = (p.addressCountry ?? "").trim();
  const country = c.length === 2 ? c.toUpperCase() : (COUNTRY_NAMES[c.toLowerCase()] ?? null);
  return { label, country };
}

export const ashby: AtsAdapter = {
  ats: "ashby",
  async fetchJobs({ slug }) {
    const data = await fetchJson(abJobsUrl(slug), AbBoard, { timeoutMs: 30_000 });
    return data.jobs
      .filter((j) => j.isListed !== false)
      .map((j): RawJob => {
        const locs = new Set<string>();
        const countries = new Set<string>();
        const add = (loc: string | null | undefined, addr: Address) => {
          const a = addrToLoc(addr);
          if (loc?.trim()) locs.add(loc.trim());
          if (a.label) locs.add(a.label);
          if (a.country) countries.add(a.country);
        };
        add(j.location, j.address);
        for (const s of j.secondaryLocations ?? []) add(s.location, s.address);
        const workplace = wt(j.workplaceType);
        return {
          externalId: j.id,
          title: j.title.trim(),
          descriptionHtml: j.descriptionHtml ?? null,
          descriptionText: j.descriptionPlain ?? null,
          applyUrl: j.jobUrl || j.applyUrl || "",
          locations: [...locs],
          countryCodes: [...countries],
          isRemote: Boolean(j.isRemote) || workplace === "remote",
          workplaceType: workplace,
          employmentType: j.employmentType ?? null,
          department: j.department ?? j.team ?? null,
          postedAt: j.publishedAt ? new Date(j.publishedAt) : null,
          salaryText:
            j.compensation?.scrapeableCompensationSalarySummary ?? j.compensation?.compensationTierSummary ?? null,
        };
      });
  },
};
