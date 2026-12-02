import { CITIES, ROLE_FAMILY_LABELS, type RoleFamily } from "@job95/core";
import { FAMILY_VALUES, type ListParams } from "@/lib/queries";
import { AutoSubmitForm } from "./AutoSubmitForm";

const TOP_CITIES = ["bengaluru", "hyderabad", "pune", "mumbai", "chennai", "ncr", "gurugram", "noida", "delhi", "kolkata", "ahmedabad", "kochi", "coimbatore", "jaipur", "indore", "chandigarh", "thiruvananthapuram"];

function Select({ name, value, label, children }: { name: string; value?: string; label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-xs font-medium muted">
      {label}
      <select name={name} defaultValue={value ?? ""} className="rounded-lg px-2 py-2 text-sm">
        {children}
      </select>
    </label>
  );
}

function Check({ name, checked, label }: { name: string; checked?: boolean; label: string }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" name={name} value="1" defaultChecked={checked} className="h-4 w-4 accent-emerald-600" />
      {label}
    </label>
  );
}

/** Filter bar. `hidden` params are fixed by the landing page (e.g. /freshers) and not shown as controls. */
export function Filters({ params, action, hidden = [] }: { params: ListParams; action: string; hidden?: Array<keyof ListParams> }) {
  const show = (k: keyof ListParams) => !hidden.includes(k);
  return (
    <AutoSubmitForm action={action} className="card rounded-xl p-4">
      <div className="flex gap-2">
        <input
          type="search"
          name="q"
          defaultValue={params.q}
          placeholder="Search title, company or skill, e.g. backend golang"
          aria-label="Search jobs"
          className="min-w-0 flex-1 rounded-lg px-3 py-2 text-sm"
        />
        <button type="submit" className="rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800">
          Search
        </button>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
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
            <option value="fresher">Fresher</option>
            <option value="0-2">0–2 yrs</option>
            <option value="2-5">2–5 yrs</option>
            <option value="5-10">5–10 yrs</option>
            <option value="10+">10+ yrs</option>
          </Select>
        )}
        {show("city") && (
          <Select name="city" value={params.city} label="City">
            <option value="">All India</option>
            {TOP_CITIES.map((c) => (
              <option key={c} value={c}>
                {c === "ncr" ? "Delhi NCR" : (CITIES[c] ?? c)}
              </option>
            ))}
          </Select>
        )}
        {show("type") && (
          <Select name="type" value={params.type} label="Company type">
            <option value="">Any</option>
            <option value="startup">Startup</option>
            <option value="product">Product</option>
            <option value="mnc">MNC</option>
            <option value="service">IT Services</option>
          </Select>
        )}
        {show("posted") && (
          <Select name="posted" value={params.posted} label="Posted within">
            <option value="">Any time</option>
            <option value="6h">6 hours</option>
            <option value="24h">24 hours</option>
            <option value="3d">3 days</option>
            <option value="7d">7 days</option>
          </Select>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
        {show("remote") && <Check name="remote" checked={params.remote} label="Remote" />}
        {show("yc") && <Check name="yc" checked={params.yc} label="YC only" />}
        {show("funded") && <Check name="funded" checked={params.funded} label="Recently funded" />}
      </div>
    </AutoSubmitForm>
  );
}
