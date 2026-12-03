import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin";
import { adminDashboard, type AdminData } from "@/lib/adminQueries";

export const metadata: Metadata = { title: "Admin · Analytics", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const PERIODS = [7, 30, 90] as const;
const nf = new Intl.NumberFormat("en-IN");
const usd = (v: number) => (v >= 1e9 ? `$${(v / 1e9).toFixed(1)}B` : v >= 1e6 ? `$${(v / 1e6).toFixed(1)}M` : `$${Math.round(v / 1e3)}K`);

function Delta({ now, before }: { now: number; before: number }) {
  if (!before) return <span className="text-xs text-muted">no earlier data</span>;
  const pct = Math.round(((now - before) / before) * 100);
  const up = pct >= 0;
  return (
    <span className={`text-xs font-semibold ${up ? "text-fresh-text" : "text-hot-text"}`}>
      {up ? "▲" : "▼"} {Math.abs(pct)}% vs previous
    </span>
  );
}

function Kpi({ label, value, hint }: { label: string; value: number; hint?: React.ReactNode }) {
  return (
    <div className="rounded-[20px] border border-line bg-surface p-4 shadow-card">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-3xl font-bold tabular-nums tracking-tight">{nf.format(value)}</p>
      <div className="mt-1 min-h-4">{hint}</div>
    </div>
  );
}

function Panel({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-[20px] border border-line bg-surface p-5 shadow-card ${className}`}>
      <h2 className="text-[15px] font-bold">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Horizontal bar rows (HTML, scales to any width). */
function Bars({ rows, empty }: { rows: Array<{ label: React.ReactNode; value: number; key: string }>; empty: string }) {
  if (!rows.length) return <p className="text-sm text-muted">{empty}</p>;
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 text-sm">
          <div className="min-w-0">
            <div className="truncate">{r.label}</div>
            <div className="mt-1 h-1.5 rounded-full bg-surface-2">
              <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(3, (r.value / max) * 100)}%` }} />
            </div>
          </div>
          <span className="tabular-nums font-semibold">{nf.format(r.value)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Daily traffic: visitor bars with page views as a lighter bar behind. */
function TrafficChart({ daily }: { daily: AdminData["daily"] }) {
  const max = Math.max(...daily.map((d) => d.pageviews), 1);
  const step = Math.ceil(daily.length / 7);
  return (
    <div>
      <div className="flex h-48 items-end gap-[3px]" role="img" aria-label="Daily visitors and page views">
        {daily.map((d) => (
          <div key={d.day} className="group relative flex h-full flex-1 flex-col justify-end" title={`${d.day}: ${d.visitors} visitors, ${d.pageviews} views, ${d.applies} apply clicks`}>
            <div className="absolute inset-x-0 bottom-0 rounded-t bg-primary/20" style={{ height: `${(d.pageviews / max) * 100}%` }} />
            <div className="relative rounded-t bg-primary transition-[height] duration-500" style={{ height: `${(d.visitors / max) * 100}%` }} />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-[3px] text-[11px] text-muted">
        {daily.map((d, i) => (
          <span key={d.day} className="flex-1 text-center">
            {i % step === 0 ? d.day.slice(5) : ""}
          </span>
        ))}
      </div>
      <div className="mt-3 flex gap-4 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5">
          <i className="h-2.5 w-2.5 rounded-sm bg-primary" /> Visitors
        </span>
        <span className="inline-flex items-center gap-1.5">
          <i className="h-2.5 w-2.5 rounded-sm bg-primary/20" /> Page views
        </span>
      </div>
    </div>
  );
}

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ d?: string }> }) {
  if (!(await isAdmin())) redirect("/admin/login");
  const { d } = await searchParams;
  const days = PERIODS.includes(Number(d) as (typeof PERIODS)[number]) ? Number(d) : 30;
  const data = await adminDashboard(days);
  const { totals, prev, product } = data;
  const conversion = totals.visitors ? Math.round((totals.applies / totals.visitors) * 1000) / 10 : 0;

  return (
    <div className="mx-auto max-w-7xl px-4 pb-10 pt-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Analytics</h1>
          <p className="mt-1 text-sm text-muted">Privacy-friendly, first-party stats. Visitors are counted per day without cookies.</p>
        </div>
        <div className="flex items-center gap-2">
          <nav className="inline-flex rounded-lg border border-line bg-surface p-1 text-sm" aria-label="Period">
            {PERIODS.map((p) => (
              <Link
                key={p}
                href={`/admin?d=${p}`}
                className={`rounded-md px-3 py-1.5 font-semibold transition ${p === days ? "bg-primary text-on-primary" : "text-fg-soft hover:text-fg"}`}
              >
                {p} days
              </Link>
            ))}
          </nav>
          <form action="/api/admin/logout" method="post">
            <button type="submit" className="rounded-lg border border-line-strong px-3 py-2 text-sm font-semibold hover:border-primary">
              Sign out
            </button>
          </form>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Visitors" value={totals.visitors} hint={<Delta now={totals.visitors} before={prev.visitors} />} />
        <Kpi label="Page views" value={totals.pageviews} hint={<Delta now={totals.pageviews} before={prev.pageviews} />} />
        <Kpi label="Apply clicks" value={totals.applies} hint={<Delta now={totals.applies} before={prev.applies} />} />
        <Kpi label="Apply rate" value={conversion} hint={<span className="text-xs text-muted">% of visitors who clicked Apply</span>} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel title={`Traffic, last ${days} days`}>
          <TrafficChart daily={data.daily} />
        </Panel>
        <Panel title="Engagement">
          <dl className="grid grid-cols-2 gap-4">
            {[
              ["Searches", totals.searches],
              ["Jobs saved", totals.saves],
              ["Shares", totals.shares],
              ["Pages / visitor", totals.visitors ? Math.round((totals.pageviews / totals.visitors) * 10) / 10 : 0],
            ].map(([k, v]) => (
              <div key={String(k)}>
                <dt className="text-sm text-muted">{k}</dt>
                <dd className="text-2xl font-bold tabular-nums">{nf.format(Number(v))}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Panel title="Top pages">
          <Bars rows={data.pages.map((p) => ({ key: p.path, label: <span className="font-mono text-[13px]">{p.path}</span>, value: p.views }))} empty="No page views yet." />
        </Panel>
        <Panel title="Where visitors come from">
          <Bars rows={data.refs.map((r) => ({ key: r.ref, label: r.ref, value: r.visitors }))} empty="No visits yet." />
        </Panel>
        <Panel title="What people search for">
          <Bars rows={data.searches.map((s) => ({ key: s.term, label: s.term, value: s.times }))} empty="No searches yet." />
        </Panel>
        <Panel title="Most-applied jobs">
          <Bars
            rows={data.applied.map((a) => ({
              key: a.slug,
              label: (
                <Link href={`/jobs/${a.slug}`} className="hover:underline">
                  {a.title}
                  {a.company && <span className="text-muted"> · {a.company}</span>}
                </Link>
              ),
              value: a.clicks,
            }))}
            empty="No apply clicks yet."
          />
        </Panel>
        <Panel title="Devices">
          <Bars rows={data.devices.map((r) => ({ key: r.device, label: r.device[0]?.toUpperCase() + r.device.slice(1), value: r.visitors }))} empty="No data yet." />
        </Panel>
        <Panel title="Countries">
          <Bars rows={data.countries.map((r) => ({ key: r.country, label: r.country === "??" ? "Unknown (local)" : r.country, value: r.visitors }))} empty="No data yet." />
        </Panel>
      </div>

      <h2 className="mt-10 text-xl font-bold tracking-tight">Product health</h2>
      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {[
          ["Open jobs", product.open_jobs],
          ["New in 24h", product.new_24h],
          ["Closed in 7 days", product.closed_7d],
          ["Companies tracked", product.companies],
          ["Recently funded", product.funded_companies],
          ["Telegram subscribers", product.subscribers],
          ["Active subscribers", product.active_subscribers],
          ["Alerts sent (7d)", product.alerts_7d],
          ["Channel posts (7d)", product.channel_posts_7d],
        ].map(([k, v]) => (
          <div key={String(k)} className="rounded-[20px] border border-line bg-surface p-4">
            <p className="text-sm text-muted">{k}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{nf.format(Number(v ?? 0))}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel title="Recent crawler runs">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-muted">
                <tr className="border-b border-line">
                  <th className="py-2 pr-3 font-semibold">Run</th>
                  <th className="py-2 pr-3 font-semibold">Started (IST)</th>
                  <th className="py-2 pr-3 font-semibold">Result</th>
                  <th className="py-2 text-right font-semibold">Errors</th>
                </tr>
              </thead>
              <tbody>
                {data.runs.map((r) => {
                  const s = r.stats;
                  const summary =
                    r.kind === "jobs"
                      ? `${s.companies_checked ?? 0} companies · +${s.new_jobs ?? 0} new · ${s.closed ?? 0} closed`
                      : r.kind === "notify"
                        ? `${s.channel_posts ?? 0} channel posts · ${s.alerts_sent ?? 0} alerts`
                        : s.phase === "funding"
                          ? `${s.headlines_parsed ?? 0} funding headlines · ${s.companies_marked_hot ?? 0} companies marked funded`
                          : `${s.verified ?? 0} boards verified`;
                  return (
                    <tr key={r.id} className="border-b border-line last:border-0">
                      <td className="py-2 pr-3 font-semibold capitalize">{r.kind}</td>
                      <td className="whitespace-nowrap py-2 pr-3 tabular-nums text-muted">
                        {r.startedAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                      </td>
                      <td className="py-2 pr-3">{r.finishedAt ? summary : <span className="text-muted">running…</span>}</td>
                      <td className={`py-2 text-right tabular-nums ${r.errors ? "font-semibold text-hot-text" : "text-muted"}`}>{r.errors}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
        <Panel title="Latest funding detected">
          {data.funding.length ? (
            <ul className="divide-y divide-line text-sm">
              {data.funding.map((f, i) => (
                <li key={i} className="flex items-center justify-between gap-3 py-2">
                  <span className="min-w-0 truncate">
                    <span className="font-semibold">{f.company}</span>
                    <span className="text-muted">
                      {f.round ? ` · ${f.round}` : ""}
                      {f.amountUsd ? ` · ${usd(f.amountUsd)}` : ""}
                    </span>
                  </span>
                  <span className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-semibold ${f.status === "accepted" ? "bg-fresh-soft text-fresh-text" : "bg-surface-2 text-muted"}`}>
                    {f.status === "accepted" ? `${f.sources} source${f.sources > 1 ? "s" : ""}` : "pending"}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">No funding events yet.</p>
          )}
        </Panel>
      </div>
    </div>
  );
}
