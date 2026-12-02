import { z } from "zod";
import { fetchJson } from "../http";
import type { AtsAdapter, RawJob, WorkplaceType } from "../types";

const LvJob = z.object({
  id: z.string(),
  text: z.string(),
  hostedUrl: z.string(),
  applyUrl: z.string().nullish(),
  createdAt: z.number().nullish(),
  country: z.string().nullish(),
  workplaceType: z.string().nullish(),
  description: z.string().nullish(),
  lists: z.array(z.object({ text: z.string().nullish(), content: z.string().nullish() })).nullish(),
  categories: z
    .object({
      commitment: z.string().nullish(),
      location: z.string().nullish(),
      team: z.string().nullish(),
      department: z.string().nullish(),
      allLocations: z.array(z.string()).nullish(),
    })
    .nullish(),
  salaryRange: z
    .object({
      min: z.number().nullish(),
      max: z.number().nullish(),
      currency: z.string().nullish(),
      interval: z.string().nullish(),
    })
    .nullish(),
});
const LvList = z.array(LvJob);

/** Lever has a separate EU-hosted API; config.region = "eu" selects it. */
export const lvJobsUrl = (slug: string, region?: unknown) =>
  `https://api${region === "eu" ? ".eu" : ""}.lever.co/v0/postings/${encodeURIComponent(slug)}?mode=json`;

function wt(s: string | null | undefined): WorkplaceType | null {
  if (s === "remote" || s === "hybrid") return s;
  if (s === "on-site" || s === "onsite") return "onsite";
  return null;
}

export const lever: AtsAdapter = {
  ats: "lever",
  async fetchJobs({ slug, config }) {
    const data = await fetchJson(lvJobsUrl(slug, config?.region), LvList, { timeoutMs: 30_000 });
    return data.map((j): RawJob => {
      const c = j.categories ?? {};
      const locations = [
        ...new Set([...(c.allLocations ?? []), ...(c.location ? [c.location] : [])].map((l) => l.trim()).filter(Boolean)),
      ];
      const listsHtml = (j.lists ?? []).map((l) => `<h3>${l.text ?? ""}</h3><ul>${l.content ?? ""}</ul>`).join("\n");
      const s = j.salaryRange;
      const salaryText =
        s && (s.min || s.max) ? `${s.currency ?? ""} ${s.min ?? ""} - ${s.max ?? ""} ${s.interval ?? ""}`.trim() : null;
      const workplace = wt(j.workplaceType);
      return {
        externalId: j.id,
        title: j.text.trim(),
        descriptionHtml: `${j.description ?? ""}\n${listsHtml}`,
        applyUrl: j.hostedUrl || j.applyUrl || "",
        locations,
        countryCodes: j.country ? [j.country.toUpperCase()] : [],
        isRemote: workplace === "remote" || locations.some((l) => /remote/i.test(l)),
        workplaceType: workplace,
        employmentType: c.commitment ?? null,
        department: c.department ?? c.team ?? null,
        postedAt: j.createdAt ? new Date(j.createdAt) : null,
        salaryText,
      };
    });
  },
};
