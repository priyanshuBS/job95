import Link from "next/link";
import { CITIES, ROLE_FAMILY_LABELS, type RoleFamily } from "@job95/core";
import { EXP_LEVEL_LABEL, EXP_LEVELS } from "@job95/db/levels";
import { FAMILY_VALUES, toQuery, type ListParams } from "@/lib/queries";
import { FEATURES } from "@/lib/site";
import { AutoSubmitForm } from "./AutoSubmitForm";
import { SlidersIcon, XIcon } from "./Icons";
import { SearchBox } from "./SearchBox";

export const EXP_LABEL: Record<string, string> = EXP_LEVEL_LABEL;
/** Options shown in the experience filter: fine-grained for 0–4 years, where most seekers are. */
const EXP_OPTIONS: Array<[string, string]> = EXP_LEVELS.map((v) => [v, EXP_LEVEL_LABEL[v]]);
export const TYPE_LABEL: Record<string, string> = { startup: "Startups", product: "Product companies", mnc: "MNCs", service: "IT services" };
const CAT_LABEL: Record<string, string> = { tech: "Tech", semi_tech: "Semi-tech", non_tech: "Non-tech", all: "All roles" };
export const POSTED_LABEL: Record<string, string> = { "6h": "Last 6 hours", "24h": "Last 24 hours", "3d": "Last 3 days", "7d": "Last 7 days" };
export const cityLabel = (c: string) => (c === "ncr" ? "Delhi NCR" : (CITIES[c] ?? c));
const famLabel = (f: string) => ROLE_FAMILY_LABELS[f as RoleFamily] ?? f;

/** "Backend jobs in Bengaluru", "“react” jobs · 0–2 yrs": a heading that says what you searched for. */
export function resultsTitle(p: ListParams): string {
  const what = p.q ? `“${p.q}”` : p.fam ? famLabel(p.fam) : p.cat === "non_tech" ? "Non-tech" : "";
  const where = p.city ? ` in ${cityLabel(p.city)}` : p.remote ? " (remote)" : "";
  const extra = [p.exp ? (p.exp === "fresher" ? "for freshers" : `${EXP_LABEL[p.exp]} experience`) : "", p.posted ? POSTED_LABEL[p.posted]?.toLowerCase() : "", p.funded ? "at funded startups" : ""].filter(Boolean);
  const base = `${what ? what + " jobs" : "Jobs"}${where}`;
  return extra.length ? `${base} · ${extra.join(" · ")}` : base;
}

export type FilterCounts = { families: Record<string, { n: number }>; cities: Array<{ city: string; n: number }> };

type Ctx = { action: string; visible: ListParams; hidden: Array<keyof ListParams> };

function hrefFor(ctx: Ctx, key: keyof ListParams, value: string | boolean | undefined) {
  return `${ctx.action}${toQuery(ctx.visible, { [key]: value, cursor: undefined })}`;
}

/* ---------------------------------------------------------------- search */

export function SearchBar({ params, ctx, shortcut = true }: { params: ListParams; ctx: Ctx; shortcut?: boolean }) {
  // Keep the other active filters when searching.
  const keep = Object.entries(ctx.visible)
    .filter(([k, v]) => k !== "q" && k !== "cursor" && v !== undefined && v !== false && v !== "")
    .map(([k, v]) => [k, v === true ? "1" : String(v)] as [string, string]);
  return <SearchBox action={ctx.action} defaultQuery={params.q ?? ""} hidden={keep} shortcut={shortcut} placeholder="Search role, skill or company" />;
}

/* ------------------------------------------------------- active pills */

function activeFilters(p: ListParams): Array<{ key: keyof ListParams; label: string }> {
  const out: Array<{ key: keyof ListParams; label: string }> = [];
  if (p.q) out.push({ key: "q", label: `“${p.q}”` });
  if (p.cat) out.push({ key: "cat", label: CAT_LABEL[p.cat] ?? p.cat });
  if (p.fam) out.push({ key: "fam", label: famLabel(p.fam) });
  if (p.exp) out.push({ key: "exp", label: EXP_LABEL[p.exp] ?? p.exp });
  if (p.city) out.push({ key: "city", label: cityLabel(p.city) });
  if (p.remote) out.push({ key: "remote", label: "Remote" });
  if (p.type) out.push({ key: "type", label: TYPE_LABEL[p.type] ?? p.type });
  if (p.yc) out.push({ key: "yc", label: "YC" });
  if (p.funded) out.push({ key: "funded", label: "Funded" });
  if (p.posted) out.push({ key: "posted", label: POSTED_LABEL[p.posted] ?? p.posted });
  return out;
}

export function ResultBar({ total, ctx }: { total: number; ctx: Ctx }) {
  const active = activeFilters(ctx.visible);
  const nf = new Intl.NumberFormat("en-IN");
  return (
    <div className="flex flex-wrap items-center gap-2">
      <p className="mr-1 text-sm text-muted">
        <span className="text-lg font-bold tabular-nums text-fg">{nf.format(total)}</span> open {total === 1 ? "role" : "roles"} · freshest first
      </p>
      {active.map((a) => (
        <Link
          key={a.key}
          href={hrefFor(ctx, a.key, undefined)}
          scroll={false}
          className="inline-flex items-center gap-1 rounded-full bg-primary-soft py-1 pl-3 pr-2 text-xs font-semibold text-primary-text transition hover:brightness-110"
          aria-label={`Remove filter ${a.label}`}
        >
          {a.label} <XIcon className="h-3 w-3" />
        </Link>
      ))}
      {active.length > 1 && (
        <Link href={ctx.action} scroll={false} className="text-xs font-semibold text-muted underline-offset-4 hover:text-fg hover:underline">
          Clear all
        </Link>
      )}
    </div>
  );
}

/* ----------------------------------------------------- desktop sidebar */

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-b border-line py-4 first:pt-0 last:border-0">
      <p className="mb-2 text-[13px] font-bold text-fg">{title}</p>
      <ul className="space-y-0.5">{children}</ul>
    </div>
  );
}

function Option({ ctx, k, value, label, count }: { ctx: Ctx; k: keyof ListParams; value: string | true; label: string; count?: number }) {
  const on = ctx.visible[k] === value;
  return (
    <li>
      <Link
        href={hrefFor(ctx, k, on ? undefined : value)}
        scroll={false}
        className={`flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13.5px] transition focus-visible:bg-surface-2 focus-visible:text-fg focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-line-strong ${on ? "bg-primary-soft font-semibold text-primary-text" : "text-fg-soft hover:bg-surface-2 hover:text-fg"}`}
      >
        <span className={`grid h-3.5 w-3.5 shrink-0 place-items-center rounded-full border ${on ? "border-primary bg-primary" : "border-line-strong"}`} aria-hidden>
          {on && <span className="h-1.5 w-1.5 rounded-full bg-on-primary" />}
        </span>
        <span className="flex-1 truncate">{label}</span>
        {on && <span className="sr-only">(selected, click to remove)</span>}
        {count !== undefined && <span className="text-xs tabular-nums text-muted">{count}</span>}
      </Link>
    </li>
  );
}

export function FilterSidebar({ ctx, counts }: { ctx: Ctx; counts: FilterCounts }) {
  const show = (k: keyof ListParams) => !ctx.hidden.includes(k);
  const fams = FAMILY_VALUES.filter((f) => (counts.families[f]?.n ?? 0) > 0)
    .sort((a, b) => (counts.families[b]?.n ?? 0) - (counts.families[a]?.n ?? 0))
    .slice(0, 10);
  return (
    <nav aria-label="Filters" className="rounded-2xl border border-line bg-surface p-5 shadow-card">
      {show("posted") && (
        <Group title="Posted">
          {Object.entries(POSTED_LABEL).map(([v, l]) => (
            <Option key={v} ctx={ctx} k="posted" value={v} label={l} />
          ))}
        </Group>
      )}
      {show("exp") && (
        <Group title="Experience">
          {EXP_OPTIONS.map(([v, l]) => (
            <Option key={v} ctx={ctx} k="exp" value={v} label={l} />
          ))}
        </Group>
      )}
      {show("fam") && (
        <Group title="Role">
          {fams.map((f) => (
            <Option key={f} ctx={ctx} k="fam" value={f} label={famLabel(f)} count={counts.families[f]?.n} />
          ))}
        </Group>
      )}
      {show("city") && (
        <Group title="City">
          {counts.cities.slice(0, 8).map((c) => (
            <Option key={c.city} ctx={ctx} k="city" value={c.city} label={cityLabel(c.city)} count={c.n} />
          ))}
        </Group>
      )}
      {show("type") && (
        <Group title="Company">
          {Object.entries(TYPE_LABEL).map(([v, l]) => (
            <Option key={v} ctx={ctx} k="type" value={v} label={l} />
          ))}
        </Group>
      )}
      <Group title="Only show">
        {show("remote") && <Option ctx={ctx} k="remote" value label="Remote jobs" />}
        {FEATURES.funded && show("funded") && <Option ctx={ctx} k="funded" value label="Recently funded" />}
        {FEATURES.yc && show("yc") && <Option ctx={ctx} k="yc" value label="Y Combinator" />}
      </Group>
      {show("cat") && (
        <Group title="Role type">
          {Object.entries(CAT_LABEL).filter(([v]) => v !== "all").map(([v, l]) => (
            <Option key={v} ctx={ctx} k="cat" value={v} label={l} />
          ))}
        </Group>
      )}
    </nav>
  );
}

/* ------------------------------------------------------- mobile filters */

type Chip = { label: string; key: keyof ListParams; value: string | boolean };
const QUICK: Chip[] = [
  { label: "Last 24h", key: "posted", value: "24h" },
  { label: "Fresher", key: "exp", value: "fresher" },
  { label: "1–2 yrs", key: "exp", value: "1-2" },
  { label: "3–4 yrs", key: "exp", value: "3-4" },
  { label: "Remote", key: "remote", value: true },
  { label: "Bengaluru", key: "city", value: "bengaluru" },
  { label: "Hyderabad", key: "city", value: "hyderabad" },
  { label: "Pune", key: "city", value: "pune" },
  { label: "Delhi NCR", key: "city", value: "ncr" },
  { label: "Backend", key: "fam", value: "backend" },
  { label: "Frontend", key: "fam", value: "frontend" },
  { label: "Data", key: "fam", value: "data" },
  ...(FEATURES.funded ? [{ label: "Funded", key: "funded" as const, value: true }] : []),
  ...(FEATURES.yc ? [{ label: "YC", key: "yc" as const, value: true }] : []),
];

export function MobileFilters({ params, ctx }: { params: ListParams; ctx: Ctx }) {
  const show = (k: keyof ListParams) => !ctx.hidden.includes(k);
  const sel = (name: keyof ListParams, label: string, value: string | undefined, options: Array<[string, string]>, any = "Any") => (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-bold text-fg-soft">{label}</span>
      <select name={name} defaultValue={value ?? ""} className="h-11 w-full rounded-xl pl-3 text-sm">
        <option value="">{any}</option>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <div className="space-y-3 lg:hidden">
      <nav aria-label="Quick filters" className="no-scrollbar relative -mx-4 flex gap-2 overflow-x-auto px-4">
        {QUICK.filter((c) => show(c.key)).map((c) => {
          const on = ctx.visible[c.key] === c.value;
          return (
            <Link
              key={`${c.key}-${String(c.value)}`}
              href={hrefFor(ctx, c.key, on ? undefined : (c.value as string | boolean))}
              scroll={false}
              className={`whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
                on ? "border-primary bg-primary text-on-primary" : "border-line-strong bg-surface text-fg-soft"
              }`}
            >
              {c.label}
              {on && <span className="sr-only"> (selected, tap to remove)</span>}
            </Link>
          );
        })}
      </nav>
      <details className="group rounded-2xl border border-line bg-surface">
        <summary className="flex cursor-pointer items-center gap-2 px-4 py-3 text-sm font-semibold">
          <SlidersIcon className="h-4 w-4" /> All filters
          <span className="ml-auto text-muted transition group-open:rotate-180" aria-hidden>
            ▾
          </span>
        </summary>
        <AutoSubmitForm action={ctx.action} className="grid grid-cols-2 gap-3 border-t border-line p-4">
          {params.q && <input type="hidden" name="q" value={params.q} />}
          {show("exp") && sel("exp", "Experience", params.exp, EXP_OPTIONS)}
          {show("posted") && sel("posted", "Posted", params.posted, Object.entries(POSTED_LABEL), "Any time")}
          {show("fam") && sel("fam", "Role", params.fam, FAMILY_VALUES.map((f) => [f, famLabel(f)]))}
          {show("city") &&
            sel("city", "City", params.city, ["bengaluru", "hyderabad", "pune", "mumbai", "chennai", "ncr", "gurugram", "noida", "kolkata", "ahmedabad", "kochi"].map((c) => [c, cityLabel(c)]), "All India")}
          {show("type") && sel("type", "Company", params.type, Object.entries(TYPE_LABEL))}
          {show("cat") && sel("cat", "Role type", params.cat, Object.entries(CAT_LABEL).filter(([v]) => v !== "all"), "All roles")}
          <div className="col-span-2 flex flex-wrap gap-2">
            {(
              [
                ["remote", "Remote", params.remote],
                ["funded", "Funded", params.funded],
                ["yc", "YC", params.yc],
              ] as const
            )
              .filter(([k]) => show(k) && (k !== "funded" || FEATURES.funded) && (k !== "yc" || FEATURES.yc))
              .map(([k, l, on]) => (
                <label key={k} className="relative inline-flex cursor-pointer items-center gap-2 rounded-full border border-line-strong px-3 py-1.5 text-sm has-[:checked]:border-primary has-[:checked]:bg-primary has-[:checked]:text-on-primary">
                  <input type="checkbox" name={k} value="1" defaultChecked={on} className="sr-only" />
                  {l}
                </label>
              ))}
          </div>
          <button type="submit" className="btn-primary col-span-2 h-11 rounded-xl text-sm font-bold">
            Show jobs
          </button>
        </AutoSubmitForm>
      </details>
    </div>
  );
}

export function filterContext(params: ListParams, action: string, hidden: Array<keyof ListParams> = []): Ctx {
  const visible: ListParams = { ...params, cursor: undefined };
  for (const k of hidden) delete visible[k];
  return { action, visible, hidden };
}
