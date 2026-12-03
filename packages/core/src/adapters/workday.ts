/**
 * Workday career sites ({tenant}.wdN.myworkdayjobs.com/{site}) load their listings from a public JSON feed
 * (/wday/cxs/{tenant}/{site}/jobs). Treated as lower-trust and crawled slowly:
 *  - robots.txt is checked for the feed path first; if it's disallowed we skip the tenant;
 *  - one request at a time per tenant, ~1 per second, and `limit` 20 (larger values return nothing);
 *  - only India listings (via the site's own location facet when it has one);
 *  - descriptions are fetched for at most WD_MAX_DETAILS new jobs per run; the rest wait for the next run.
 * 403 / 429 surface as HttpError so the crawler backs off and, after repeated failures, deactivates the tenant.
 */
import { z } from "zod";
import { HttpError, fetchJson, sleep } from "../http";
import { robotsAllowed } from "../robots";
import type { AtsAdapter, FetchJobsOptions, RawJob, WorkplaceType } from "../types";

const PAGE = 20;
const GAP_MS = 1100;
const MAX_PAGES = Number(process.env.WD_MAX_PAGES) || 25; // 500 India jobs per tenant is plenty
const MAX_DETAILS = Number(process.env.WD_MAX_DETAILS) || 60;

type FacetValue = { descriptor?: string | null; id?: string | null; facetParameter?: string | null; values?: FacetValue[] | null };
const FacetValueSchema: z.ZodType<FacetValue> = z.lazy(() =>
  z.object({
    descriptor: z.string().nullish(),
    id: z.string().nullish(),
    facetParameter: z.string().nullish(),
    values: z.array(FacetValueSchema).nullish(),
  }),
);
const Facet = z.object({ facetParameter: z.string(), values: z.array(FacetValueSchema).nullish() });
const Posting = z.object({
  title: z.string(),
  externalPath: z.string(),
  locationsText: z.string().nullish(),
  postedOn: z.string().nullish(),
  bulletFields: z.array(z.string()).nullish(),
});
const ListResp = z.object({ total: z.number().nullish(), jobPostings: z.array(Posting).nullish(), facets: z.array(Facet).nullish() });
const Detail = z.object({
  jobPostingInfo: z.object({
    id: z.string().nullish(),
    title: z.string(),
    jobDescription: z.string().nullish(),
    location: z.string().nullish(),
    additionalLocations: z.array(z.string()).nullish(),
    timeType: z.string().nullish(),
    remoteType: z.string().nullish(),
    startDate: z.string().nullish(),
    jobReqId: z.string().nullish(),
    externalUrl: z.string().nullish(),
    country: z.object({ alpha2Code: z.string().nullish() }).nullish(),
  }),
});

export type WorkdayConfig = { host: string; tenant: string; site: string };

const base = (c: WorkdayConfig) => `https://${c.host}/wday/cxs/${c.tenant}/${c.site}`;

/** Find the site's India filter: a country-level value named "India", else every "India, <city>" value. */
export function indiaFacet(facets: Array<{ facetParameter: string; values?: FacetValue[] | null }>): Record<string, string[]> | null {
  const exact: Array<[string, string]> = [];
  const partial: Array<[string, string]> = [];
  const walk = (param: string, values: FacetValue[] | null | undefined) => {
    for (const v of values ?? []) {
      if (v.values?.length) walk(v.facetParameter || param, v.values);
      if (!v.id || !v.descriptor) continue;
      if (/^india$/i.test(v.descriptor.trim())) exact.push([param, v.id]);
      else if (/^india\b|\bindia$/i.test(v.descriptor.trim())) partial.push([param, v.id]);
    }
  };
  for (const f of facets) walk(f.facetParameter, f.values);
  const pick = exact.length ? exact.slice(0, 1) : partial;
  if (!pick.length) return null;
  const out: Record<string, string[]> = {};
  // Only one facet parameter, so values are OR-ed (several cities), never AND-ed.
  const param = pick[0]![0];
  out[param] = pick.filter(([p]) => p === param).map(([, id]) => id);
  return out;
}

/** "Posted Today" / "Posted Yesterday" / "Posted 3 Days Ago" / "Posted 30+ Days Ago" → Date. */
export function parsePostedOn(s: string | null | undefined, now = new Date()): Date | null {
  if (!s) return null;
  const day = 86_400_000;
  if (/today/i.test(s)) return now;
  if (/yesterday/i.test(s)) return new Date(now.getTime() - day);
  const m = s.match(/(\d+)\+?\s*days?/i);
  return m ? new Date(now.getTime() - Number(m[1]) * day) : null;
}

function workplace(remoteType: string | null | undefined): WorkplaceType | null {
  if (!remoteType) return null;
  if (/remote/i.test(remoteType)) return "remote";
  if (/hybrid|flex/i.test(remoteType)) return "hybrid";
  if (/on[\s-]?site|office/i.test(remoteType)) return "onsite";
  return null;
}

/** Stable id: the requisition id at the end of the path ("…_JR2028483"), else the path. */
export const workdayId = (externalPath: string) => externalPath.match(/_([A-Za-z0-9-]+)$/)?.[1] ?? externalPath;

export const workday: AtsAdapter = {
  ats: "workday",
  async fetchJobs({ config }, opts: FetchJobsOptions = {}) {
    const c = config as Partial<WorkdayConfig> | undefined;
    if (!c?.host || !c.tenant || !c.site) throw new Error("workday: missing host/tenant/site");
    const cfg = c as WorkdayConfig;
    if (!(await robotsAllowed(`${base(cfg)}/jobs`))) throw new HttpError(403, `${base(cfg)}/jobs`, "robots.txt disallows the Workday feed");

    const post = (offset: number, appliedFacets: Record<string, string[]>) =>
      fetchJson(`${base(cfg)}/jobs`, ListResp, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ appliedFacets, limit: PAGE, offset, searchText: "" }),
        timeoutMs: 25_000,
        retries: 1,
      });

    const first = await post(0, {});
    const facet = indiaFacet(first.facets ?? []);
    const postings: Array<z.infer<typeof Posting>> = [];
    if (facet) {
      for (let page = 0; page < MAX_PAGES; page++) {
        await sleep(GAP_MS);
        const r = await post(page * PAGE, facet);
        postings.push(...(r.jobPostings ?? []));
        if ((r.jobPostings ?? []).length < PAGE || postings.length >= (r.total ?? 0)) break;
      }
    } else {
      // No location facet: walk the newest postings and keep the ones whose location text says India.
      postings.push(...(first.jobPostings ?? []));
      for (let page = 1; page < Math.min(MAX_PAGES, 10); page++) {
        await sleep(GAP_MS);
        const r = await post(page * PAGE, {});
        postings.push(...(r.jobPostings ?? []));
        if ((r.jobPostings ?? []).length < PAGE) break;
      }
    }

    const inIndia = (p: z.infer<typeof Posting>) => Boolean(facet) || /india|bengaluru|bangalore|hyderabad|pune|chennai|mumbai|gurugram|gurgaon|noida|delhi|kolkata|ahmedabad|kochi/i.test(p.locationsText ?? "");
    const known = opts.knownIds ?? new Set<string>();
    const seen = new Set<string>();
    const out: RawJob[] = [];
    let details = 0;
    for (const p of postings.filter(inIndia)) {
      const id = workdayId(p.externalPath);
      if (seen.has(id)) continue;
      seen.add(id);
      const applyUrl = `https://${cfg.host}/${cfg.site}${p.externalPath}`;
      const locText = p.locationsText && !/^\d+\s+locations?$/i.test(p.locationsText) ? p.locationsText : "India";
      if (known.has(id)) {
        // Already stored: list data is enough to keep it open (the crawler won't overwrite the description).
        out.push({ externalId: id, title: p.title.trim(), applyUrl, locations: [locText], countryCodes: ["IN"], partial: true });
        continue;
      }
      if (details >= MAX_DETAILS) continue; // picked up by the next run
      details++;
      await sleep(GAP_MS);
      try {
        const d = (await fetchJson(`${base(cfg)}${p.externalPath}`, Detail, { timeoutMs: 20_000, retries: 1 })).jobPostingInfo;
        out.push({
          externalId: id,
          title: d.title.trim(),
          descriptionHtml: d.jobDescription ?? null,
          applyUrl: d.externalUrl || applyUrl,
          locations: [d.location, ...(d.additionalLocations ?? [])].filter((l): l is string => Boolean(l)),
          countryCodes: d.country?.alpha2Code ? [d.country.alpha2Code.toUpperCase()] : ["IN"],
          isRemote: /remote/i.test(d.remoteType ?? ""),
          workplaceType: workplace(d.remoteType),
          employmentType: d.timeType ?? null,
          postedAt: parsePostedOn(p.postedOn) ?? (d.startDate ? new Date(d.startDate) : null),
        });
      } catch (err) {
        if (err instanceof HttpError && (err.status === 403 || err.status === 429)) throw err; // back off the whole tenant
      }
    }
    return out;
  },
};
