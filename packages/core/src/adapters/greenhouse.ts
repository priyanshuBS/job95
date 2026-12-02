import { z } from "zod";
import { fetchJson } from "../http";
import type { AtsAdapter, RawJob } from "../types";

const GhJob = z.object({
  id: z.union([z.number(), z.string()]),
  title: z.string(),
  absolute_url: z.string(),
  location: z.object({ name: z.string().nullish() }).nullish(),
  updated_at: z.string().nullish(),
  first_published: z.string().nullish(),
  content: z.string().nullish(),
  departments: z.array(z.object({ name: z.string() })).nullish(),
  offices: z.array(z.object({ name: z.string().nullish(), location: z.string().nullish() })).nullish(),
});
const GhBoard = z.object({ jobs: z.array(GhJob) });

export const ghJobsUrl = (slug: string) =>
  `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(slug)}/jobs?content=true`;

function toDate(s: string | null | undefined): Date | null {
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

export const greenhouse: AtsAdapter = {
  ats: "greenhouse",
  async fetchJobs({ slug }) {
    const data = await fetchJson(ghJobsUrl(slug), GhBoard, { timeoutMs: 30_000 });
    return data.jobs.map((j): RawJob => {
      const locs = new Set<string>();
      if (j.location?.name) locs.add(j.location.name.trim());
      for (const o of j.offices ?? []) {
        const l = (o.location || o.name || "").trim();
        if (l) locs.add(l);
      }
      const locations = [...locs];
      return {
        externalId: String(j.id),
        title: j.title.trim(),
        descriptionHtml: j.content ?? null,
        applyUrl: j.absolute_url,
        locations,
        isRemote: locations.some((l) => /remote/i.test(l)),
        department: j.departments?.[0]?.name ?? null,
        postedAt: toDate(j.first_published) ?? toDate(j.updated_at),
      };
    });
  },
};
