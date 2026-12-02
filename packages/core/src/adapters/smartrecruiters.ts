import { z } from "zod";
import { fetchJson, mapLimit } from "../http";
import type { AtsAdapter, FetchJobsOptions, RawJob, WorkplaceType } from "../types";

const Loc = z
  .object({
    city: z.string().nullish(),
    region: z.string().nullish(),
    country: z.string().nullish(),
    remote: z.boolean().nullish(),
    hybrid: z.boolean().nullish(),
    fullLocation: z.string().nullish(),
  })
  .nullish();

const Label = z.object({ id: z.string().nullish(), label: z.string().nullish() }).nullish();

const SrPosting = z.object({
  id: z.string(),
  name: z.string(),
  releasedDate: z.string().nullish(),
  location: Loc,
  department: z.object({ label: z.string().nullish() }).nullish(),
  function: Label,
  typeOfEmployment: Label,
  experienceLevel: Label,
  company: z.object({ identifier: z.string().nullish(), name: z.string().nullish() }).nullish(),
});
const SrList = z.object({ totalFound: z.number(), offset: z.number().nullish(), content: z.array(SrPosting) });

const Section = z.object({ title: z.string().nullish(), text: z.string().nullish() }).nullish();
const SrDetail = z.object({
  postingUrl: z.string().nullish(),
  applyUrl: z.string().nullish(),
  jobAd: z
    .object({
      sections: z
        .object({ jobDescription: Section, qualifications: Section, additionalInformation: Section })
        .partial()
        .nullish(),
    })
    .nullish(),
});

const API = "https://api.smartrecruiters.com/v1/companies";
/** Detail calls per run per company (list endpoint has no description). */
const MAX_DETAILS = Number(process.env.SR_MAX_DETAILS) || 150;

export const srListUrl = (slug: string, offset = 0, country?: string) =>
  `${API}/${encodeURIComponent(slug)}/postings?limit=100&offset=${offset}${country ? `&country=${country}` : ""}`;

function wt(l: z.infer<typeof Loc>): WorkplaceType | null {
  if (l?.remote) return "remote";
  if (l?.hybrid) return "hybrid";
  return l ? "onsite" : null;
}

export const smartrecruiters: AtsAdapter = {
  ats: "smartrecruiters",
  async fetchJobs({ slug }, opts: FetchJobsOptions = {}) {
    // India only: keeps the payload small for global companies (Bosch etc.).
    const postings: Array<z.infer<typeof SrPosting>> = [];
    for (let offset = 0; offset < 2000; offset += 100) {
      const page = await fetchJson(srListUrl(slug, offset, "in"), SrList, { timeoutMs: 30_000 });
      postings.push(...page.content);
      if (page.content.length < 100 || postings.length >= page.totalFound) break;
    }

    const known = opts.knownIds ?? new Set<string>();
    const needDetail = postings.filter((p) => !known.has(p.id)).slice(0, MAX_DETAILS);
    const details = new Map<string, z.infer<typeof SrDetail>>();
    await mapLimit(needDetail, 3, async (p) => {
      try {
        details.set(p.id, await fetchJson(`${API}/${encodeURIComponent(slug)}/postings/${p.id}`, SrDetail, { timeoutMs: 20_000 }));
      } catch {
        /* list data is still usable */
      }
    });

    return postings.map((p): RawJob => {
      const d = details.get(p.id);
      const sec = d?.jobAd?.sections;
      const level = p.experienceLevel?.id ?? "";
      const levelNote = /entry_level|internship/.test(level) ? `<p>Experience level: ${p.experienceLevel?.label ?? "Entry level"}</p>` : "";
      const html = sec
        ? [sec.jobDescription, sec.qualifications, sec.additionalInformation]
            .filter(Boolean)
            .map((s) => `<h3>${s?.title ?? ""}</h3>${s?.text ?? ""}`)
            .join("\n") + levelNote
        : undefined;
      const loc = p.location;
      const label = loc?.fullLocation || [loc?.city, loc?.region, loc?.country?.toUpperCase()].filter(Boolean).join(", ");
      const company = p.company?.identifier || slug;
      return {
        externalId: p.id,
        title: p.name.trim(),
        descriptionHtml: html ?? null,
        partial: html === undefined,
        applyUrl: d?.postingUrl || `https://jobs.smartrecruiters.com/${encodeURIComponent(company)}/${p.id}`,
        locations: label ? [label] : [],
        countryCodes: loc?.country ? [loc.country.toUpperCase()] : [],
        isRemote: Boolean(loc?.remote),
        workplaceType: wt(loc),
        employmentType: p.typeOfEmployment?.label ?? null,
        department: p.department?.label || p.function?.label || null,
        postedAt: p.releasedDate ? new Date(p.releasedDate) : null,
      };
    });
  },
};
