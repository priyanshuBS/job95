"use client";

import { useEffect, useRef, useState } from "react";

const RECENT_KEY = "j95.recent";
const POPULAR = ["SDE 1", "Frontend", "Data analyst", "Product manager", "DevOps", "Java", "Python", "React"];
const EXP: Array<{ value: string; label: string; hint: string }> = [
  { value: "", label: "Any experience", hint: "Show every level" },
  { value: "fresher", label: "Fresher", hint: "New grads and interns" },
  { value: "0-2", label: "0–2 years", hint: "Early career" },
  { value: "2-5", label: "2–5 years", hint: "Mid-level" },
  { value: "5-10", label: "5–10 years", hint: "Senior" },
  { value: "10+", label: "10+ years", hint: "Lead and principal" },
];

type City = { value: string; label: string; n: number };
type Panel = "what" | "where" | "exp" | null;

function readRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 5) : [];
  } catch {
    return [];
  }
}

const bare = { background: "transparent", border: 0, boxShadow: "none" } as const;
const nf = new Intl.NumberFormat("en-IN");

/* Segment styles. Written out in full so Tailwind can see every class. */
const SEG =
  "relative flex min-w-0 flex-col rounded-[20px] px-5 py-2.5 text-left transition-[background-color,box-shadow] duration-200 hover:bg-[color-mix(in_srgb,var(--fg)_5%,transparent)] md:rounded-full";
/** Lifted white pill: segment is focused or its panel is open. */
const SEG_ON = "!bg-seg-active shadow-[0_10px_28px_-12px_rgb(60_30_10/0.35),0_0_0_1px_var(--line)] md:before:opacity-0";
const SEG_FOCUS_WITHIN = "focus-within:!bg-seg-active focus-within:shadow-[0_10px_28px_-12px_rgb(60_30_10/0.35),0_0_0_1px_var(--line)]";
const SEG_FOCUS_VISIBLE = "focus-visible:outline-none focus-visible:!bg-seg-active focus-visible:shadow-[0_10px_28px_-12px_rgb(60_30_10/0.35),0_0_0_1px_var(--line)]";
/** Thin divider on the left of Where / Experience (desktop). */
const DIVIDER =
  "md:before:absolute md:before:left-0 md:before:top-1/2 md:before:h-8 md:before:-translate-y-1/2 md:before:border-l md:before:border-line";

const PANEL = "anim-in absolute inset-x-0 top-full z-30 mt-3 rounded-3xl border border-line bg-elevated text-fg shadow-lift";

const Check = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-primary" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="m5 12 5 5 9-10" />
  </svg>
);

/** Arrow keys move between options; Home/End jump; Escape closes. */
function listKeys(e: React.KeyboardEvent<HTMLElement>, close: () => void) {
  const opts = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[role="option"]'));
  const i = opts.indexOf(document.activeElement as HTMLElement);
  const go = (n: number) => {
    e.preventDefault();
    opts[Math.max(0, Math.min(n, opts.length - 1))]?.focus();
  };
  if (e.key === "ArrowDown" || e.key === "ArrowRight") go(i + 1);
  else if (e.key === "ArrowUp" || e.key === "ArrowLeft") go(i - 1);
  else if (e.key === "Home") go(0);
  else if (e.key === "End") go(opts.length - 1);
  else if (e.key === "Escape") {
    e.preventDefault();
    close();
  }
}

function Option({ selected, onPick, children, className = "" }: { selected: boolean; onPick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      onClick={onPick}
      className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm transition-colors focus-visible:outline-none ${
        selected ? "bg-primary-soft font-semibold text-primary-text" : "text-fg hover:bg-surface-2 focus-visible:bg-surface-2"
      } ${className}`}
    >
      {children}
    </button>
  );
}

/**
 * Home search: What (role/skill/company) + Where (city or remote) + Experience, in one step.
 * Where / Experience open panels that match the What suggestions (no native selects).
 * A plain GET form to "/"; empty fields are left out of the URL.
 */
export function HeroSearch({ cities, remote }: { cities: City[]; remote: number }) {
  const [q, setQ] = useState("");
  const [city, setCity] = useState("");
  const [exp, setExp] = useState("");
  const [panel, setPanel] = useState<Panel>(null);
  const [recent, setRecent] = useState<string[]>([]);
  const form = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const whereBtn = useRef<HTMLButtonElement>(null);
  const expBtn = useRef<HTMLButtonElement>(null);
  const submitBtn = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => setRecent(readRecent()), []);

  // "/" focuses the search from anywhere on the page.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === "/" && !e.metaKey && !e.ctrlKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && !t.isContentEditable) {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Click outside closes any panel.
  useEffect(() => {
    if (!panel) return;
    const onDown = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setPanel(null);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [panel]);

  /** Toggle a list panel; when opened from the keyboard, focus the selected option. */
  const openList = (p: "where" | "exp", viaKeyboard: boolean) => {
    setPanel((cur) => (cur === p ? null : p));
    if (viaKeyboard)
      requestAnimationFrame(() => {
        const l = listRef.current;
        (l?.querySelector<HTMLElement>('[aria-selected="true"]') ?? l?.querySelector<HTMLElement>('[role="option"]'))?.focus();
      });
  };

  const triggerKeys = (p: "where" | "exp") => (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== "ArrowDown") return;
    e.preventDefault();
    if (panel !== p) openList(p, true);
    else listRef.current?.querySelector<HTMLElement>('[role="option"]')?.focus();
  };

  const pickCity = (v: string) => {
    setCity(v);
    setPanel("exp"); // Airbnb-style flow: Where → Experience → Search
    requestAnimationFrame(() => expBtn.current?.focus());
  };
  const pickExp = (v: string) => {
    setExp(v);
    setPanel(null);
    requestAnimationFrame(() => submitBtn.current?.focus());
  };

  const onSubmit = () => {
    const term = q.trim();
    if (term) {
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify([term, ...readRecent().filter((r) => r.toLowerCase() !== term.toLowerCase())].slice(0, 5)));
      } catch {
        /* storage blocked */
      }
    }
    // Keep the URL tidy: don't send an empty "q".
    const el = input.current;
    if (el && !el.value) {
      el.disabled = true;
      setTimeout(() => (el.disabled = false), 0);
    }
  };

  const submitWith = (term: string) => {
    setQ(term);
    setPanel(null);
    requestAnimationFrame(() => form.current?.requestSubmit());
  };

  const cityText = city === "" ? "Anywhere in India" : city === "remote" ? "Remote" : (cities.find((c) => c.value === city)?.label ?? city);
  const expText = EXP.find((x) => x.value === exp)?.label ?? "Any experience";

  return (
    <div ref={box} className="relative mx-auto w-full max-w-[52rem] text-left">
      <form
        ref={form}
        action="/"
        method="get"
        role="search"
        aria-label="Search jobs"
        onSubmit={onSubmit}
        className={`grid grid-cols-2 gap-2 rounded-[28px] border border-line bg-search-bg p-2 shadow-search transition-colors duration-200 md:grid-cols-[1.45fr_1fr_1fr_auto] md:items-center md:gap-0 md:rounded-full md:pl-0 md:focus-within:bg-seg-idle ${
          panel ? "md:bg-seg-idle" : ""
        }`}
      >
        {city && <input type="hidden" name="city" value={city} />}
        {exp && <input type="hidden" name="exp" value={exp} />}

        {/* What */}
        <label className={`${SEG} ${SEG_FOCUS_WITHIN} col-span-2 cursor-text md:col-span-1 md:px-7 ${panel === "what" ? SEG_ON : ""}`}>
          <span className="text-[12.5px] font-bold text-fg">What</span>
          <span className="flex items-center gap-2">
            <input
              ref={input}
              type="search"
              name="q"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onFocus={() => setPanel("what")}
              onKeyDown={(e) => e.key === "Escape" && (setPanel(null), input.current?.blur())}
              maxLength={100}
              autoComplete="off"
              enterKeyHint="search"
              placeholder="Role, skill or company"
              className="w-full min-w-0 p-0 text-[15px] text-search-ink outline-none placeholder:text-search-muted [&::-webkit-search-cancel-button]:hidden"
              style={bare}
            />
            {q ? (
              <button
                type="button"
                onClick={() => {
                  setQ("");
                  input.current?.focus();
                }}
                className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-search-muted hover:bg-line hover:text-fg"
                aria-label="Clear search"
              >
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" aria-hidden>
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            ) : (
              <kbd className="hidden rounded-md border border-line-strong px-1.5 text-[11px] font-semibold text-search-muted md:block" aria-hidden>
                /
              </kbd>
            )}
          </span>
        </label>

        {/* Where */}
        <button
          ref={whereBtn}
          type="button"
          aria-haspopup="listbox"
          aria-expanded={panel === "where"}
          aria-label={`Where: ${cityText}`}
          onClick={(e) => openList("where", e.detail === 0)}
          onKeyDown={triggerKeys("where")}
          className={`${SEG} ${DIVIDER} ${SEG_FOCUS_VISIBLE} bg-seg-idle md:bg-transparent md:px-6 ${panel === "where" ? SEG_ON : ""}`}
        >
          <span className="text-[12.5px] font-bold text-fg">Where</span>
          <span className={`truncate text-[15px] ${city ? "text-search-ink" : "text-search-muted"}`}>{cityText}</span>
        </button>

        {/* Experience */}
        <button
          ref={expBtn}
          type="button"
          aria-haspopup="listbox"
          aria-expanded={panel === "exp"}
          aria-label={`Experience: ${expText}`}
          onClick={(e) => openList("exp", e.detail === 0)}
          onKeyDown={triggerKeys("exp")}
          className={`${SEG} ${DIVIDER} ${SEG_FOCUS_VISIBLE} bg-seg-idle md:bg-transparent md:px-6 ${panel === "exp" ? SEG_ON : ""}`}
        >
          <span className="text-[12.5px] font-bold text-fg">Experience</span>
          <span className={`truncate text-[15px] ${exp ? "text-search-ink" : "text-search-muted"}`}>{expText}</span>
        </button>

        <button
          ref={submitBtn}
          type="submit"
          className="btn-primary col-span-2 inline-flex h-12 items-center justify-center gap-2 px-6 text-[15px] font-semibold shadow-card hover:shadow-lift md:col-span-1 md:h-14 md:w-14 md:px-0"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden>
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <span className="md:sr-only">Search jobs</span>
        </button>
      </form>

      {/* What: recent + popular suggestions */}
      {panel === "what" && !q.trim() && (
        <div className={`${PANEL} p-4 md:right-auto md:w-[26rem]`}>
          {recent.length > 0 && (
            <div className="mb-3">
              <p className="px-1 text-xs font-bold text-muted">Recent searches</p>
              <ul className="mt-1">
                {recent.map((r) => (
                  <li key={r}>
                    <button type="button" onClick={() => submitWith(r)} className="flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left text-sm hover:bg-surface-2">
                      <svg viewBox="0 0 24 24" className="h-4 w-4 text-muted" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
                        <circle cx="12" cy="12" r="9" />
                        <path d="M12 7v5l3 2" />
                      </svg>
                      {r}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="px-1 text-xs font-bold text-muted">Popular right now</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {POPULAR.map((p) => (
              <button key={p} type="button" onClick={() => submitWith(p)} className="rounded-full border border-line-strong px-3 py-1.5 text-sm font-medium transition hover:border-primary hover:text-primary-text">
                {p}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Where: anywhere / remote / cities with live counts */}
      {panel === "where" && (
        <div
          ref={listRef}
          role="listbox"
          aria-label="Choose a city"
          onKeyDown={(e) => listKeys(e, () => (setPanel(null), whereBtn.current?.focus()))}
          className={`${PANEL} max-h-[min(28rem,70vh)] overflow-y-auto p-3 md:left-[30%] md:right-auto md:w-[26rem]`}
        >
          {[
            { value: "", label: "Anywhere in India", hint: "All cities", d: "M12 21s7-6.1 7-11.5A7 7 0 0 0 5 9.5C5 14.9 12 21 12 21Zm0-9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" },
            { value: "remote", label: "Remote", hint: `${nf.format(remote)} open roles`, d: "M3 11.5 12 4l9 7.5M5.5 9.5V20h13V9.5M10 20v-5h4v5" },
          ].map((o) => (
            <Option key={o.value || "any"} selected={city === o.value} onPick={() => pickCity(o.value)}>
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-fg-soft ${city === o.value ? "bg-surface" : "bg-surface-2"}`}>
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d={o.d} />
                </svg>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block">{o.label}</span>
                <span className="block text-xs font-normal text-muted">{o.hint}</span>
              </span>
              {city === o.value && <Check />}
            </Option>
          ))}
          <p className="px-3 pb-1 pt-3 text-xs font-bold text-muted">Popular cities</p>
          <div className="grid grid-cols-2 gap-0.5">
            {cities.map((c) => (
              <Option key={c.value} selected={city === c.value} className="py-2" onPick={() => pickCity(c.value)}>
                <span className="min-w-0 flex-1 truncate">{c.label}</span>
                <span className={`text-xs tabular-nums ${city === c.value ? "text-primary-text" : "text-muted"}`}>{nf.format(c.n)}</span>
              </Option>
            ))}
          </div>
        </div>
      )}

      {/* Experience: levels with a short hint */}
      {panel === "exp" && (
        <div
          ref={listRef}
          role="listbox"
          aria-label="Choose experience"
          onKeyDown={(e) => listKeys(e, () => (setPanel(null), expBtn.current?.focus()))}
          className={`${PANEL} p-3 md:left-auto md:right-0 md:w-[20rem]`}
        >
          {EXP.map((x) => (
            <Option key={x.value || "any"} selected={exp === x.value} onPick={() => pickExp(x.value)}>
              <span className="min-w-0 flex-1">
                <span className="block">{x.label}</span>
                <span className="block text-xs font-normal text-muted">{x.hint}</span>
              </span>
              {exp === x.value && <Check />}
            </Option>
          ))}
        </div>
      )}
    </div>
  );
}
