import "server-only";
import { getHttpDb } from "@job95/db/http";
import { sql } from "drizzle-orm";

type Row = Record<string, unknown>;

async function q<T extends Row>(query: ReturnType<typeof sql>): Promise<T[]> {
  const res = await getHttpDb().execute(query);
  return ((res as unknown as { rows?: T[] }).rows ?? (res as unknown as T[])) as T[];
}
const n = (v: unknown) => Number(v ?? 0);

/** Everything the /admin dashboard shows, for the last `days` days. */
export async function adminDashboard(days: number) {
  const since = sql`now() - make_interval(days => ${days})`;
  const prevSince = sql`now() - make_interval(days => ${days * 2})`;

  const [totals, prev, daily, pages, refs, searches, devices, countries, applied, product, runs, funding] = await Promise.all([
    q(sql`
      select
        (select count(*) from (select distinct date_trunc('day', ts), visitor from analytics_events where ts > ${since}) d) as visitors,
        count(*) filter (where type = 'pageview') as pageviews,
        count(*) filter (where type = 'apply') as applies,
        count(*) filter (where type = 'save') as saves,
        count(*) filter (where type = 'share') as shares,
        count(*) filter (where type = 'pageview' and meta ? 'q') as searches
      from analytics_events where ts > ${since}`),
    q(sql`
      select
        (select count(*) from (select distinct date_trunc('day', ts), visitor from analytics_events where ts > ${prevSince} and ts <= ${since}) d) as visitors,
        count(*) filter (where type = 'pageview') as pageviews,
        count(*) filter (where type = 'apply') as applies
      from analytics_events where ts > ${prevSince} and ts <= ${since}`),
    q(sql`
      select to_char(d, 'YYYY-MM-DD') as day,
        coalesce(count(distinct e.visitor) filter (where e.id is not null), 0) as visitors,
        coalesce(count(e.id) filter (where e.type = 'pageview'), 0) as pageviews,
        coalesce(count(e.id) filter (where e.type = 'apply'), 0) as applies
      from generate_series(date_trunc('day', now()) - make_interval(days => ${days - 1}), date_trunc('day', now()), interval '1 day') d
      left join analytics_events e on date_trunc('day', e.ts) = d
      group by d order by d`),
    q(sql`select path, count(*) as views, count(distinct visitor) as visitors from analytics_events where type = 'pageview' and ts > ${since} group by path order by views desc limit 10`),
    q(sql`select coalesce(ref_host, 'Direct / none') as ref, count(distinct visitor) as visitors from analytics_events where type = 'pageview' and ts > ${since} group by 1 order by 2 desc limit 8`),
    q(sql`select meta->>'q' as term, count(*) as times from analytics_events where type = 'pageview' and meta ? 'q' and ts > ${since} group by 1 order by 2 desc limit 10`),
    q(sql`select coalesce(device, 'unknown') as device, count(distinct visitor) as visitors from analytics_events where ts > ${since} group by 1 order by 2 desc`),
    q(sql`select coalesce(country, '??') as country, count(distinct visitor) as visitors from analytics_events where ts > ${since} group by 1 order by 2 desc limit 6`),
    q(sql`
      select e.job_slug as slug, j.title, c.name as company, count(*) as clicks
      from analytics_events e left join jobs j on j.slug = e.job_slug left join companies c on c.id = j.company_id
      where e.type = 'apply' and e.ts > ${since} and e.job_slug is not null
      group by 1, 2, 3 order by clicks desc limit 8`),
    q(sql`
      select
        (select count(*) from jobs where status = 'open') as open_jobs,
        (select count(*) from jobs where status = 'open' and least(first_seen_at, coalesce(posted_at, first_seen_at)) > now() - interval '24 hours') as new_24h,
        (select count(*) from jobs where closed_at > now() - interval '7 days') as closed_7d,
        (select count(*) from companies where active) as companies,
        (select count(*) from companies where is_hot) as funded_companies,
        (select count(*) from subscribers) as subscribers,
        (select count(*) from subscribers where not paused and setup_step is null) as active_subscribers,
        (select count(*) from alerts_sent where sent_at > now() - interval '7 days') as alerts_7d,
        (select count(*) from jobs where posted_to_channel_at > now() - interval '7 days') as channel_posts_7d`),
    q(sql`select id, kind, started_at, finished_at, stats, jsonb_array_length(errors) as errors from crawl_runs order by id desc limit 8`),
    q(sql`select company_name_raw as company, round, amount_usd, source_count, status, announced_at from funding_events order by announced_at desc limit 6`),
  ]);

  const t = totals[0] ?? {};
  const p = prev[0] ?? {};
  return {
    totals: { visitors: n(t.visitors), pageviews: n(t.pageviews), applies: n(t.applies), saves: n(t.saves), shares: n(t.shares), searches: n(t.searches) },
    prev: { visitors: n(p.visitors), pageviews: n(p.pageviews), applies: n(p.applies) },
    daily: daily.map((d) => ({ day: String(d.day), visitors: n(d.visitors), pageviews: n(d.pageviews), applies: n(d.applies) })),
    pages: pages.map((r) => ({ path: String(r.path), views: n(r.views), visitors: n(r.visitors) })),
    refs: refs.map((r) => ({ ref: String(r.ref), visitors: n(r.visitors) })),
    searches: searches.map((r) => ({ term: String(r.term), times: n(r.times) })),
    devices: devices.map((r) => ({ device: String(r.device), visitors: n(r.visitors) })),
    countries: countries.map((r) => ({ country: String(r.country), visitors: n(r.visitors) })),
    applied: applied.map((r) => ({ slug: String(r.slug), title: r.title ? String(r.title) : String(r.slug), company: r.company ? String(r.company) : "", clicks: n(r.clicks) })),
    product: Object.fromEntries(Object.entries(product[0] ?? {}).map(([k, v]) => [k, n(v)])) as Record<string, number>,
    runs: runs.map((r) => ({
      id: n(r.id),
      kind: String(r.kind),
      startedAt: new Date(String(r.started_at)),
      finishedAt: r.finished_at ? new Date(String(r.finished_at)) : null,
      stats: (r.stats ?? {}) as Record<string, unknown>,
      errors: n(r.errors),
    })),
    funding: funding.map((r) => ({
      company: String(r.company),
      round: r.round ? String(r.round) : null,
      amountUsd: r.amount_usd ? n(r.amount_usd) : null,
      sources: n(r.source_count),
      status: String(r.status),
      at: r.announced_at ? new Date(String(r.announced_at)) : null,
    })),
  };
}
export type AdminData = Awaited<ReturnType<typeof adminDashboard>>;
