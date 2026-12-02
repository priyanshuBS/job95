import Link from "next/link";
import { CITIES, ROLE_FAMILY_LABELS, type RoleFamily } from "@job95/core";
import { FAMILY_VALUES, toQuery, type ListParams } from "@/lib/queries";
import { AutoSubmitForm } from "./AutoSubmitForm";
import { SearchIcon, SlidersIcon, XIcon } from "./Icons";

const TOP_CITIES = ["bengaluru", "hyderabad", "pune", "mumbai", "chennai", "ncr", "gurugram", "noida", "delhi", "kolkata", "ahmedabad", "kochi", "coimbatore", "jaipur", "indore", "chandigarh", "thiruvananthapuram"];

const EXP_LABEL: Record<string, string> = { fresher: "Fresher", "0-2": "0–2 yrs", "2-5": "2–5 yrs", "5-10": "5–10 yrs", "10+": "10+ yrs" };
const TYPE_LABEL: Record<string, string> = { startup: "Startups", product: "Product cos", mnc: "MNCs", service: "IT services" };
const CAT_LABEL: Record<string, string> = { tech: "Tech", semi_tech: "Semi-tech", non_tech: "Non-tech", all: "All roles" };
const POSTED_LABEL: Record<string, string> = { "6h": "Last 6 hours", "24h": "Last 24 hours", "3d": "Last 3 days", "7d": "Last 7 days" };
const cityLabel = (c: string) => (c === "ncr" ? "Delhi NCR" : (CITIES[c] ?? c));

type Chip = { label: string; key: keyof ListParams; value: string | boolean };

/** One-tap toggles. Ordered by what most job seekers in India filter on first. */
const QUICK: Chip[] = [
  { label: "Last 24h", key: "posted", value: "24h" },
  { label: "Fresher", key: "exp", value: "fresher" },
  { label: "Remote", key: "remote", value: true },
  { label: "Bengaluru", key: "city", value: "bengaluru" },
  { label: "Hyderabad", key: "city", value: "hyderabad" },
  { label: "Pune", key: "city", value: "pune" },
  { label: "Delhi NCR", key: "city", value: "ncr" },
  { label: "Backend", key: "fam", value: "backend" },
  { label: "Frontend", key: "fam", value: "frontend" },
  { label: "Data", key: "fam", value: "data" },
  { label: "Startups", key: "type", value: "startup" },
  { label: "Funded", key: "funded", value: true },
  { label: "YC", key: "yc", value: true },
];

function Select({ name, value, label, children }: { name: string; value?: string; label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-muted">{label}</span>
      <select name={name} defaultValue={value ?? ""} className="h-10 rounded-xl px-3 text-sm">
        {children}
      </select>
    </label>
  );
}

function Check({ name, checked, label }: { name: string; checked?: boolean; label: string }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-line-strong px-3 py-1.5 text-sm has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-paper">
      <input type="checkbox" name={name} value="1" defaultChecked={checked} className="sr-only" />
      {label}
    </label>
  );
}

/** Human labels for the active filters, each with a "remove" link. */
function activeFilters(p: ListParams): Array<{ key: keyof ListParams; label: string }> {
  const out: Array<{ key: keyof ListParams; label: string }> = [];
  if (p.q) out.push({ key: "q", label: `“${p.q}”` });
  if (p.cat) out.push({ key: "cat", label: CAT_LABEL[p.cat] ?? p.cat });
  if (p.fam) out.push({ key: "fam", label: ROLE_FAMILY_LABELS[p.fam as RoleFamily] ?? p.fam });
  if (p.exp) out.push({ key: "exp", label: EXP_LABEL[p.exp] ?? p.exp });
  if (p.city) out.push({ key: "city", label: cityLabel(p.city) });
  if (p.remote) out.push({ key: "remote", label: "Remote" });
  if (p.type) out.push({ key: "type", label: TYPE_LABEL[p.type] ?? p.type });
  if (p.yc) out.push({ key: "yc", label: "YC" });
  if (p.funded) out.push({ key: "funded", label: "Funded" });
  if (p.posted) out.push({ key: "posted", label: POSTED_LABEL[p.posted] ?? p.posted });
  return out;
}

export function Filters({
  params,
  action,
  hidden = [],
  total,
}: {
  params: ListParams;
  action: string;
  hidden?: Array<keyof ListParams>;
  total: number;
}) {
  const show = (k: keyof ListParams) => !hidden.includes(k);
  // Params that are part of the URL path (landing pages) are not repeated in links.
  const visible: ListParams = { ...params, cursor: undefined };
  for (const k of hidden) delete visible[k];
  const active = activeFilters(visible);
  const advancedCount = active.filter((a) => a.key !== "q").length;
  const nf = new Intl.NumberFormat("en-IN");

  const chipHref = (c: Chip) => {
    const on = visible[c.key] === c.value;
    return { on, href: `${action}${toQuery(visible, { [c.key]: on ? undefined : c.value, cursor: undefined })}` };
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-line bg-surface p-3 shadow-soft sm:p-4">
        <AutoSubmitForm action={action}>
          <div className="flex gap-2">
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">Search jobs</span>
              <SearchIcon className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
              <input
                type="search"
                name="q"
                defaultValue={params.q}
                placeholder="Role, company or skill, e.g. backend golang"
                className="h-12 w-full rounded-xl pl-12 pr-4 text-[15px] placeholder:text-muted"
              />
            </label>
            <button type="submit" className="h-12 rounded-xl bg-btn px-5 text-sm font-bold text-btn-ink transition hover:opacity-90">
              Search
            </button>
          </div>

          <details className="group mt-3">
            <summary className="inline-flex cursor-pointer select-none items-center gap-2 rounded-full px-1 py-1 text-sm font-semibold text-ink-soft hover:text-ink">
              <SlidersIcon className="h-4 w-4" />
              All filters
              {advancedCount > 0 && <span className="rounded-full bg-lime px-1.5 font-mono text-[11px] font-bold text-lime-ink">{advancedCount}</span>}
              <span className="text-muted transition group-open:rotate-180" aria-hidden>
                ▾
              </span>
            </summary>
            <div className="mt-3 grid grid-cols-2 gap-3 border-t border-line pt-4 sm:grid-cols-3 lg:grid-cols-6">
              {show("cat") && (
                <Select name="cat" value={params.cat} label="Role">
                  <option value="">Tech + Semi-tech</option>
                  <option value="tech">Tech</option>
                  <option value="semi_tech">Semi-tech</option>
                  <option value="non_tech">Non-tech</option>
                  <option value="all">All roles</option>
                </Select>
              )}
              {show("fam") && (
                <Select name="fam" value={params.fam} label="Role type">
                  <option value="">Any</option>
                  {FAMILY_VALUES.map((f) => (
                    <option key={f} value={f}>
                      {ROLE_FAMILY_LABELS[f as RoleFamily]}
                    </option>
                  ))}
                </Select>
              )}
              {show("exp") && (
                <Select name="exp" value={params.exp} label="Experience">
                  <option value="">Any</option>
                  {Object.entries(EXP_LABEL).map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </Select>
              )}
              {show("city") && (
                <Select name="city" value={params.city} label="City">
                  <option value="">All India</option>
                  {TOP_CITIES.map((c) => (
                    <option key={c} value={c}>
                      {cityLabel(c)}
                    </option>
                  ))}
                </Select>
              )}
              {show("type") && (
                <Select name="type" value={params.type} label="Company">
                  <option value="">Any</option>
                  {Object.entries(TYPE_LABEL).map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </Select>
              )}
              {show("posted") && (
                <Select name="posted" value={params.posted} label="Posted">
                  <option value="">Any time</option>
                  {Object.entries(POSTED_LABEL).map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </Select>
              )}
              <div className="col-span-full flex flex-wrap gap-2">
                {show("remote") && <Check name="remote" checked={params.remote} label="Remote only" />}
                {show("funded") && <Check name="funded" checked={params.funded} label="Recently funded" />}
                {show("yc") && <Check name="yc" checked={params.yc} label="Y Combinator" />}
              </div>
            </div>
          </details>
        </AutoSubmitForm>
      </div>

      {/* One-tap chips */}
      <nav aria-label="Quick filters" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        {QUICK.filter((c) => show(c.key)).map((c) => {
          const { on, href } = chipHref(c);
          return (
            <Link
              key={`${c.key}-${String(c.value)}`}
              href={href}
              scroll={false}
              className={`whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
                on ? "border-ink bg-ink text-paper" : "border-line-strong bg-surface text-ink-soft hover:border-ink hover:text-ink"
              }`}
            >
              {on && <span aria-hidden>✓ </span>}
              {c.label}
              {on && <span className="sr-only"> (selected, tap to remove)</span>}
            </Link>
          );
        })}
      </nav>

      {/* Result summary + removable filters */}
      <div className="flex flex-wrap items-center gap-2">
        <p className="mr-1 text-sm text-muted">
          <span className="font-mono text-base font-bold text-ink">{nf.format(total)}</span> {total === 1 ? "job" : "jobs"} · freshest first
        </p>
        {active.map((a) => (
          <Link
            key={a.key}
            href={`${action}${toQuery(visible, { [a.key]: undefined, cursor: undefined })}`}
            className="inline-flex items-center gap-1 rounded-full bg-lime-soft py-1 pl-3 pr-2 text-xs font-semibold text-ink transition hover:bg-lime hover:text-lime-ink"
            aria-label={`Remove filter ${a.label}`}
            scroll={false}
          >
            {a.label} <XIcon className="h-3 w-3" />
          </Link>
        ))}
        {active.length > 1 && (
          <Link href={action} className="text-xs font-semibold text-muted underline-offset-4 hover:text-ink hover:underline" scroll={false}>
            Clear all
          </Link>
        )}
      </div>
    </div>
  );
}
