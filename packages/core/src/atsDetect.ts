/**
 * ATS detector: careers page / domain / company name → verified ATS target.
 *  1. Fetch careers page(s) (robots.txt respected), regex known ATS hosts (incl. iframes/scripts).
 *  2. Try common slug guesses directly against Greenhouse / Lever / Ashby JSON APIs.
 *  3. Every candidate is confirmed by calling its JSON endpoint.
 */
import { z } from "zod";
import { abJobsUrl, ghJobsUrl, lvJobsUrl, srListUrl } from "./adapters";
import { fetchText, politeFetch } from "./http";
import { classifyLocation } from "./location";
import { robotsAllowed } from "./robots";
import { slugify } from "./text";
import type { Ats, AtsConfig } from "./types";

export type AtsCandidate = { ats: Ats; slug: string; config: AtsConfig; evidence: string };
export type VerifiedAts = AtsCandidate & {
  jobCount: number;
  /** Jobs located in India / remote-open-to-India (null when the ATS can't tell cheaply). */
  indiaJobCount: number | null;
  boardName?: string | null;
};

const PATTERNS: Array<{ ats: Ats; re: RegExp; build: (m: RegExpMatchArray) => { slug: string; config: AtsConfig } | null }> = [
  {
    ats: "greenhouse",
    re: /(?:boards|job-boards)(?:\.eu)?\.greenhouse\.io\/(?:embed\/job_board(?:\/js)?\?for=|v1\/boards\/)?([a-z0-9_-]+)/gi,
    build: (m) => ({ slug: (m[1] ?? "").toLowerCase(), config: {} }),
  },
  {
    ats: "greenhouse",
    re: /boards-api\.greenhouse\.io\/v1\/boards\/([a-z0-9_-]+)/gi,
    build: (m) => ({ slug: (m[1] ?? "").toLowerCase(), config: {} }),
  },
  {
    ats: "lever",
    re: /(?:jobs|api)(\.eu)?\.lever\.co\/(?:v0\/postings\/)?([a-z0-9_.-]+)/gi,
    build: (m) => ({ slug: (m[2] ?? "").toLowerCase(), config: m[1] ? { region: "eu" } : {} }),
  },
  {
    ats: "ashby",
    re: /(?:jobs\.ashbyhq\.com|api\.ashbyhq\.com\/posting-api\/job-board)\/([a-z0-9_.%-]+)/gi,
    build: (m) => ({ slug: decodeURIComponent(m[1] ?? ""), config: {} }),
  },
  {
    ats: "workday",
    re: /([a-z0-9-]+)\.(wd\d+)\.myworkdayjobs\.com\/(?:wday\/cxs\/[a-z0-9_-]+\/)?(?:[a-z]{2}-[a-z]{2}\/)?([a-z0-9_-]+)/gi,
    build: (m) => {
      const tenant = (m[1] ?? "").toLowerCase();
      const site = m[3] ?? "";
      if (!tenant || !site || /^(wday|job|jobs|en-us)$/i.test(site)) return null;
      return { slug: `${tenant}/${site}`, config: { host: `${tenant}.${m[2]}.myworkdayjobs.com`, tenant, site } };
    },
  },
  {
    ats: "smartrecruiters",
    re: /(?:careers|jobs)\.smartrecruiters\.com\/([a-z0-9_-]+)/gi,
    build: (m) => ({ slug: m[1] ?? "", config: {} }),
  },
];

const IGNORE_SLUGS = new Set(["embed", "v1", "jobs", "api", "js", "css", "static", "assets", "favicon.ico", "careers", "job", "search", "home", "include", "en", "s"]);

/** Extract ATS candidates from arbitrary HTML/text. */
export function extractAtsCandidates(html: string, evidence = "html"): AtsCandidate[] {
  const out = new Map<string, AtsCandidate>();
  for (const p of PATTERNS) {
    for (const m of html.matchAll(p.re)) {
      const built = p.build(m);
      if (!built || !built.slug || IGNORE_SLUGS.has(built.slug.toLowerCase())) continue;
      const key = `${p.ats}:${built.slug.toLowerCase()}`;
      if (!out.has(key)) out.set(key, { ats: p.ats, slug: built.slug, config: built.config, evidence });
    }
  }
  return [...out.values()];
}

/* ------------------------------------------------------------ verification */

const GhCount = z.object({ jobs: z.array(z.object({ location: z.object({ name: z.string().nullish() }).nullish() })) });
const GhBoardMeta = z.object({ name: z.string().nullish() });
const LvCount = z.array(
  z.object({
    country: z.string().nullish(),
    workplaceType: z.string().nullish(),
    categories: z.object({ location: z.string().nullish(), allLocations: z.array(z.string()).nullish() }).nullish(),
  }),
);
const AbAddr = z.object({ postalAddress: z.object({ addressCountry: z.string().nullish(), addressLocality: z.string().nullish() }).nullish() }).nullish();
const AbCount = z.object({
  jobs: z.array(
    z.object({
      location: z.string().nullish(),
      isRemote: z.boolean().nullish(),
      address: AbAddr,
      secondaryLocations: z.array(z.object({ location: z.string().nullish(), address: AbAddr })).nullish(),
    }),
  ),
});

const inIndia = (locations: Array<string | null | undefined>, extra: { countryCodes?: string[]; isRemote?: boolean } = {}) =>
  classifyLocation({ locations: locations.filter((l): l is string => Boolean(l)), ...extra }).keep;
const addrText = (a: z.infer<typeof AbAddr>) => [a?.postalAddress?.addressLocality, a?.postalAddress?.addressCountry].filter(Boolean).join(", ");
type WdValue = { descriptor?: string | null; count?: number | null; values?: WdValue[] | null };
const WdValueSchema: z.ZodType<WdValue> = z.lazy(() =>
  z.object({ descriptor: z.string().nullish(), count: z.number().nullish(), values: z.array(WdValueSchema).nullish() }),
);
const WdCount = z.object({
  total: z.number().nullish(),
  jobPostings: z.array(z.unknown()).nullish(),
  facets: z.array(z.object({ values: z.array(WdValueSchema).nullish() })).nullish(),
});

/** India jobs on a Workday site, from its location facet counts ("India" or the sum of "India, <city>"). */
export function workdayIndiaCount(facets: Array<{ values?: WdValue[] | null }>): number {
  let exact = 0;
  let cities = 0;
  const walk = (vals: WdValue[] | null | undefined) => {
    for (const v of vals ?? []) {
      walk(v.values);
      const d = v.descriptor?.trim() ?? "";
      if (/^india$/i.test(d)) exact = Math.max(exact, v.count ?? 0);
      else if (/^india,/i.test(d)) cities += v.count ?? 0;
    }
  };
  for (const f of facets) walk(f.values);
  return exact || cities;
}
const SrCount = z.object({
  totalFound: z.number().nullish(),
  content: z.array(z.object({ company: z.object({ name: z.string().nullish() }).nullish() })).nullish(),
});

async function getJson(url: string, init: { method?: string; body?: string; headers?: Record<string, string> } = {}): Promise<unknown | null> {
  try {
    const res = await politeFetch(url, { ...init, retries: 1, timeoutMs: 20_000 });
    if (!res.ok) {
      await res.body?.cancel().catch(() => {});
      return null;
    }
    return await res.json();
  } catch {
    return null;
  }
}

/** Confirm a candidate by calling the ATS JSON endpoint. Returns null if it doesn't respond like a real board. */
export async function verifyCandidate(c: AtsCandidate): Promise<VerifiedAts | null> {
  switch (c.ats) {
    case "greenhouse": {
      const d = GhCount.safeParse(await getJson(ghJobsUrl(c.slug).replace("?content=true", "")));
      if (!d.success) return null;
      const meta = GhBoardMeta.safeParse(await getJson(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(c.slug)}`));
      const india = d.data.jobs.filter((j) => inIndia([j.location?.name])).length;
      return { ...c, jobCount: d.data.jobs.length, indiaJobCount: india, boardName: meta.success ? meta.data.name : null };
    }
    case "lever": {
      const d = LvCount.safeParse(await getJson(lvJobsUrl(c.slug, c.config.region)));
      if (!d.success) return null;
      const india = d.data.filter((j) =>
        inIndia([...(j.categories?.allLocations ?? []), j.categories?.location], {
          countryCodes: j.country ? [j.country.toUpperCase()] : [],
          isRemote: j.workplaceType === "remote",
        }),
      ).length;
      return { ...c, jobCount: d.data.length, indiaJobCount: india };
    }
    case "ashby": {
      const d = AbCount.safeParse(await getJson(abJobsUrl(c.slug)));
      if (!d.success) return null;
      const india = d.data.jobs.filter((j) =>
        inIndia([j.location, addrText(j.address), ...(j.secondaryLocations ?? []).flatMap((x) => [x.location, addrText(x.address)])], {
          isRemote: Boolean(j.isRemote),
        }),
      ).length;
      return { ...c, jobCount: d.data.jobs.length, indiaJobCount: india };
    }
    case "workday": {
      const { host, tenant, site } = c.config;
      if (!host || !tenant || !site || workdayPaused()) return null;
      const feed = `https://${host}/wday/cxs/${tenant}/${site}/jobs`;
      if (!(await robotsAllowed(feed))) return null;
      const d = WdCount.safeParse(
        await getJson(feed, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ appliedFacets: {}, limit: 1, offset: 0, searchText: "" }),
        }),
      );
      if (!d.success || !d.data.jobPostings) return null;
      return { ...c, jobCount: d.data.total ?? d.data.jobPostings.length, indiaJobCount: workdayIndiaCount(d.data.facets ?? []) };
    }
    case "smartrecruiters": {
      // SmartRecruiters answers 200 + empty list for unknown companies, so require ≥1 posting.
      const d = SrCount.safeParse(await getJson(srListUrl(c.slug).replace("limit=100", "limit=1")));
      if (!d.success || !d.data.totalFound) return null;
      const ind = SrCount.safeParse(await getJson(srListUrl(c.slug, 0, "in").replace("limit=100", "limit=1")));
      return {
        ...c,
        jobCount: d.data.totalFound,
        indiaJobCount: ind.success ? (ind.data.totalFound ?? 0) : null,
        boardName: d.data.content?.[0]?.company?.name ?? null,
      };
    }
    default:
      return null;
  }
}

/* --------------------------------------------------------------- guessing */

export function slugGuesses(name: string, domain?: string | null): string[] {
  const clean = name
    .replace(/\b(inc|llc|ltd|limited|pvt|private|technologies|technology|tech|labs|software|solutions|india|corp|corporation|co)\b\.?/gi, " ")
    .trim();
  const g = new Set<string>();
  const add = (s: string) => {
    const v = s.toLowerCase().replace(/^-+|-+$/g, "");
    if (v.length >= 2 && v.length <= 60) g.add(v);
  };
  add(name.toLowerCase().replace(/[^a-z0-9]/g, ""));
  add(clean.toLowerCase().replace(/[^a-z0-9]/g, ""));
  add(slugify(name));
  add(slugify(clean));
  if (domain) {
    const base = domain.replace(/^https?:\/\//, "").replace(/^www\./, "").split(/[./]/)[0] ?? "";
    add(base);
  }
  return [...g];
}

/* ------------------------------------------------------------- detection */

export type DetectInput = {
  name: string;
  domain?: string | null;
  careersUrl?: string | null;
  /** HQ country (ISO-2). Indian companies' guessed boards must show India jobs. */
  hq?: string | null;
  hint?: { ats: Ats; slug: string; config?: AtsConfig } | null;
  /** Large employers: also look for a Workday career site (via the tenant's robots.txt). */
  tryWorkday?: boolean;
};
export type DetectResult = { verified: VerifiedAts | null; tried: string[] };

const MAX_PAGES = 7;
const MAX_FOLLOW = 2;
const WD_DATA_CENTERS = ["wd1", "wd3", "wd5", "wd12"];
const WD_SKIP_SITE = /research|recruitads|talentcommunity|refreshfacet|contractor|alumni|internal|referral/i;

/** Site names a Workday tenant lists in its robots.txt ("Allow: /External/"). */
export function workdaySitesFromRobots(robots: string): string[] {
  const out: string[] = [];
  for (const m of robots.matchAll(/^\s*allow:\s*\/([A-Za-z0-9_-]+)\/?\s*$/gim)) {
    const site = m[1]!;
    if (!WD_SKIP_SITE.test(site) && !out.includes(site)) out.push(site);
  }
  return out;
}

/** Workday candidates for a tenant: read its robots.txt (which exists for bots to read) to learn its career sites. */
/**
 * Workday rate-limits aggressively. One 429 anywhere pauses every Workday check in this process for
 * 30 minutes, and name guesses are capped per process (a discovery run), so we never hammer it.
 */
let workdayPausedUntil = 0;
let workdayGuessProbes = 0;
const WD_GUESS_PROBES_PER_RUN = Number(process.env.WD_GUESS_PROBES_PER_RUN) || 60;
export const workdayPaused = () => Date.now() < workdayPausedUntil;

async function workdayCandidates(tenant: string, dcs: string[], evidence: string): Promise<AtsCandidate[]> {
  for (const dc of dcs) {
    if (workdayPaused()) return [];
    if (evidence === "guess" && ++workdayGuessProbes > WD_GUESS_PROBES_PER_RUN) return [];
    const host = `${tenant}.${dc}.myworkdayjobs.com`;
    let text = "";
    try {
      const res = await politeFetch(`https://${host}/robots.txt`, { timeoutMs: 10_000, retries: 0, hostGapMs: 1500 });
      if (res.status === 429 || res.status === 403) {
        workdayPausedUntil = Date.now() + 30 * 60_000;
        await res.body?.cancel().catch(() => {});
        return [];
      }
      if (res.status !== 200) {
        await res.body?.cancel().catch(() => {});
        continue;
      }
      text = await res.text();
    } catch {
      continue;
    }
    const sites = workdaySitesFromRobots(text).slice(0, 4);
    if (sites.length) return sites.map((site) => ({ ats: "workday" as const, slug: `${tenant}/${site}`, config: { host, tenant, site }, evidence }));
  }
  return [];
}
const JOB_LINK_TEXT =
  /open(ings|\s+(roles|positions))|job\s*openings|current\s+openings|view\s+(all\s+)?(jobs|roles|openings|positions)|see\s+(all\s+)?(jobs|roles|openings)|explore\s+(jobs|roles)|join\s+us|we['’]re\s+hiring/i;
const JOB_LINK_PATH = /\/(careers?|jobs)\/(openings|positions|search|list|all|open-roles)/i;

/** Same-site links that look like a jobs listing ("Open positions", "/careers/openings", "View jobs"). */
export function jobLinks(html: string, pageUrl: string): string[] {
  let origin: URL;
  try {
    origin = new URL(pageUrl);
  } catch {
    return [];
  }
  const site = origin.hostname.replace(/^www\./, "").split(".").slice(-2).join(".");
  const out: string[] = [];
  for (const m of html.matchAll(/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]{0,200}?)<\/a>/gi)) {
    const href = m[1] ?? "";
    const text = (m[2] ?? "").replace(/<[^>]+>/g, " ");
    if (!JOB_LINK_TEXT.test(text) && !JOB_LINK_PATH.test(href)) continue;
    try {
      const u = new URL(href, origin);
      if (!/^https?:$/.test(u.protocol) || !u.hostname.endsWith(site)) continue; // other hosts: caught by ATS patterns
      const s = u.toString();
      if (s !== pageUrl && !out.includes(s)) out.push(s);
    } catch {
      /* ignore bad hrefs */
    }
  }
  return out;
}

function careerPageUrls(input: DetectInput): string[] {
  const urls: string[] = [];
  if (input.careersUrl) urls.push(input.careersUrl);
  if (input.domain) {
    const d = input.domain.replace(/^https?:\/\//, "").replace(/\/.*$/, "");
    const bare = d.replace(/^www\./, "");
    urls.push(`https://${d}/careers`, `https://careers.${bare}`, `https://${d}/jobs`, `https://jobs.${bare}`, `https://${d}/company/careers`);
  }
  return [...new Set(urls)];
}

function rank(c: VerifiedAts): number {
  // Prefer boards with India jobs, then boards with any jobs, then JSON-friendly ATSs.
  const order: Record<Ats, number> = { greenhouse: 5, ashby: 5, lever: 5, smartrecruiters: 4, workday: 2, other: 0 };
  return ((c.indiaJobCount ?? 0) > 0 ? 10_000 + Math.min(c.indiaJobCount ?? 0, 999) : 0) + (c.jobCount > 0 ? 1000 : 0) + order[c.ats];
}

/**
 * Accept rule for a verified candidate. Hints and careers-page links are trusted;
 * slug guesses can collide with other companies ("clear", "pine", "navi"), so they must
 * match the board name (when exposed) and, for Indian companies, actually list India jobs.
 */
export function acceptCandidate(v: VerifiedAts, input: Pick<DetectInput, "name" | "hq" | "tryWorkday">): boolean {
  if (v.evidence !== "guess") return true;
  // Lever / Ashby boards don't expose a company name, and big employers rarely use them: a guessed
  // "analog" board is far more likely a small startup than Analog Devices.
  if (input.tryWorkday && (v.ats === "lever" || v.ats === "ashby")) return false;
  if (!nameMatches(v.boardName, input.name)) return false;
  if (input.hq === "IN" && !(v.indiaJobCount && v.indiaJobCount > 0)) return false;
  return v.jobCount > 0;
}

function nameMatches(boardName: string | null | undefined, name: string): boolean {
  if (!boardName) return true;
  const a = boardName.toLowerCase().replace(/[^a-z0-9]/g, "");
  const b = name.toLowerCase().replace(/[^a-z0-9]/g, "");
  return a.includes(b.slice(0, 5)) || b.includes(a.slice(0, 5));
}

export async function detectAts(input: DetectInput, opts: { guess?: boolean; fetchPages?: boolean } = {}): Promise<DetectResult> {
  const { guess = true, fetchPages = true } = opts;
  const tried: string[] = [];
  const verified: VerifiedAts[] = [];
  const seen = new Set<string>();

  const tryCandidates = async (cands: AtsCandidate[]) => {
    for (const c of cands) {
      const key = `${c.ats}:${c.slug.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      tried.push(`${key} (${c.evidence})`);
      const v = await verifyCandidate(c);
      if (v) verified.push(v);
    }
  };

  // 0. Hint from seed list.
  if (input.hint) await tryCandidates([{ ats: input.hint.ats, slug: input.hint.slug, config: input.hint.config ?? {}, evidence: "hint" }]);
  if (verified.some((v) => (v.indiaJobCount ?? v.jobCount) > 0)) return { verified: best(verified), tried };

  // 1. Careers pages.
  if (fetchPages) {
    const queue = careerPageUrls(input);
    const fetched = new Set<string>();
    let followed = 0;
    for (let qi = 0; qi < queue.length && fetched.size < MAX_PAGES; qi++) {
      const url = queue[qi]!;
      if (fetched.has(url)) continue;
      fetched.add(url);
      try {
        if (!(await robotsAllowed(url))) {
          tried.push(`robots-disallowed ${url}`);
          continue;
        }
        const page = await fetchText(url, { timeoutMs: 12_000, retries: 0 });
        if (!page) continue;
        const cands = extractAtsCandidates(`${page.url}\n${page.text}`, `page:${url}`);
        await tryCandidates(cands);
        if (verified.some((v) => (v.indiaJobCount ?? v.jobCount) > 0)) break;
        // No hiring system linked here: follow a couple of "open positions" links on the same site.
        if (!cands.length && followed < MAX_FOLLOW) {
          for (const link of jobLinks(page.text, page.url).slice(0, MAX_FOLLOW - followed)) {
            queue.splice(qi + 1, 0, link);
            followed++;
          }
        }
      } catch {
        tried.push(`fetch-failed ${url}`);
      }
    }
  }
  if (verified.some((v) => v.jobCount > 0)) return { verified: best(verified), tried };

  // 2. Workday: hinted tenant, or (large employers) the first two name-based tenant guesses.
  const wdTenants: Array<{ tenant: string; dcs: string[]; evidence: string }> = [];
  if (input.hint?.ats === "workday" && input.hint.config?.tenant && !input.hint.config.site) {
    const host = String(input.hint.config.host ?? "");
    const dc = host.match(/\.(wd\d+)\./)?.[1];
    wdTenants.push({ tenant: String(input.hint.config.tenant), dcs: dc ? [dc] : WD_DATA_CENTERS, evidence: "hint" });
  }
  if (input.tryWorkday && guess) {
    const fromDomain = input.domain ? slugGuesses("", input.domain) : [];
    const tenants = [...new Set([...fromDomain, ...slugGuesses(input.name)])].filter((t) => /^[a-z0-9]+$/.test(t)).slice(0, 1);
    for (const t of tenants) wdTenants.push({ tenant: t, dcs: WD_DATA_CENTERS.slice(0, 3), evidence: "guess" });
  }
  for (const t of wdTenants) {
    if (verified.some((v) => v.ats === "workday" && (v.indiaJobCount ?? 0) > 0)) break;
    tried.push(`workday-robots:${t.tenant}`);
    await tryCandidates(await workdayCandidates(t.tenant, t.dcs, t.evidence));
  }
  if (verified.some((v) => (v.indiaJobCount ?? 0) > 0)) return { verified: best(verified.filter((v) => acceptCandidate(v, input))), tried };

  // 3. Slug guesses against JSON APIs.
  if (guess) {
    const cands: AtsCandidate[] = [];
    for (const slug of slugGuesses(input.name, input.domain)) {
      for (const ats of ["greenhouse", "lever", "ashby", "smartrecruiters"] as const) cands.push({ ats, slug, config: {}, evidence: "guess" });
    }
    await tryCandidates(cands);
  }

  const filtered = verified.filter((v) => acceptCandidate(v, input));
  return { verified: best(filtered), tried };
}

function best(list: VerifiedAts[]): VerifiedAts | null {
  if (!list.length) return null;
  return [...list].sort((a, b) => rank(b) - rank(a))[0] ?? null;
}
