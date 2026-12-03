"use client";

import { useEffect, useRef, useState } from "react";

const RECENT_KEY = "j95.recent";
const POPULAR = ["SDE 1", "Frontend", "Data analyst", "Product manager", "DevOps", "Java", "Python", "React"];
const EXP: Array<[string, string]> = [
  ["", "Any experience"],
  ["fresher", "Fresher"],
  ["0-2", "0–2 years"],
  ["2-5", "2–5 years"],
  ["5-10", "5–10 years"],
  ["10+", "10+ years"],
];

function readRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 5) : [];
  } catch {
    return [];
  }
}

const selectStyle = { background: "transparent", border: 0, boxShadow: "none" } as const;

/**
 * Home search: What (role/skill/company) + Where (city or remote) + Experience, in one step.
 * A plain GET form to "/", so it works before JavaScript loads. Empty fields are dropped from the URL.
 */
export function HeroSearch({ cities }: { cities: Array<{ value: string; label: string }> }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  const form = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);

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

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const onSubmit = () => {
    const f = form.current;
    if (!f) return;
    const term = q.trim();
    if (term) {
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify([term, ...readRecent().filter((r) => r.toLowerCase() !== term.toLowerCase())].slice(0, 5)));
      } catch {
        /* storage blocked */
      }
    }
    // Keep the URL tidy: don't send empty fields.
    for (const el of Array.from(f.elements) as Array<HTMLInputElement | HTMLSelectElement>) {
      if (el.name && !el.value) el.disabled = true;
    }
    setTimeout(() => {
      for (const el of Array.from(f.elements) as Array<HTMLInputElement | HTMLSelectElement>) el.disabled = false;
    }, 0);
  };

  const pick = (term: string) => {
    setQ(term);
    setOpen(false);
    requestAnimationFrame(() => form.current?.requestSubmit());
  };

  const showPanel = open && !q.trim();

  return (
    <div ref={box} className="relative mx-auto w-full max-w-[52rem] text-left">
      <form
        ref={form}
        action="/"
        method="get"
        role="search"
        aria-label="Search jobs"
        onSubmit={onSubmit}
        className="grid grid-cols-2 gap-2 rounded-[28px] border border-line bg-search-bg p-2 shadow-search transition-colors duration-200 md:grid-cols-[1.45fr_1fr_1fr_auto] md:items-center md:gap-0 md:rounded-full md:p-2 md:pl-0 md:focus-within:bg-seg-idle"
      >
        {/* What */}
        <label className="col-span-2 flex min-w-0 cursor-text flex-col rounded-[20px] px-5 py-2.5 transition-[background-color,box-shadow] duration-200 hover:bg-[color-mix(in_srgb,var(--fg)_5%,transparent)] focus-within:!bg-seg-active focus-within:shadow-[0_10px_28px_-12px_rgb(60_30_10/0.35),0_0_0_1px_var(--line)] md:col-span-1 md:rounded-full md:px-7">
          <span className="text-[12.5px] font-bold text-fg">What</span>
          <span className="flex items-center gap-2">
            <input
              ref={input}
              type="search"
              name="q"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onFocus={() => setOpen(true)}
              onKeyDown={(e) => e.key === "Escape" && (setOpen(false), input.current?.blur())}
              maxLength={100}
              autoComplete="off"
              enterKeyHint="search"
              placeholder="Role, skill or company"
              className="w-full min-w-0 p-0 text-[15px] text-search-ink outline-none placeholder:text-search-muted focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden"
              style={selectStyle}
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
        <label className="relative flex min-w-0 cursor-pointer flex-col rounded-[20px] bg-seg-idle px-5 py-2.5 transition-[background-color,box-shadow] duration-200 hover:bg-[color-mix(in_srgb,var(--fg)_5%,transparent)] focus-within:!bg-seg-active focus-within:shadow-[0_10px_28px_-12px_rgb(60_30_10/0.35),0_0_0_1px_var(--line)] md:rounded-full md:bg-transparent md:px-6 md:focus-within:before:opacity-0 md:before:absolute md:before:left-0 md:before:top-1/2 md:before:h-8 md:before:-translate-y-1/2 md:before:border-l md:before:border-line">
          <span className="text-[12.5px] font-bold text-fg">Where</span>
          <select name="city" defaultValue="" className="w-full cursor-pointer appearance-none p-0 text-[15px] text-search-ink outline-none focus-visible:outline-none" style={selectStyle}>
            <option value="">Anywhere in India</option>
            <option value="remote">Remote</option>
            {cities.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </label>

        {/* Experience */}
        <label className="relative flex min-w-0 cursor-pointer flex-col rounded-[20px] bg-seg-idle px-5 py-2.5 transition-[background-color,box-shadow] duration-200 hover:bg-[color-mix(in_srgb,var(--fg)_5%,transparent)] focus-within:!bg-seg-active focus-within:shadow-[0_10px_28px_-12px_rgb(60_30_10/0.35),0_0_0_1px_var(--line)] md:rounded-full md:bg-transparent md:px-6 md:focus-within:before:opacity-0 md:before:absolute md:before:left-0 md:before:top-1/2 md:before:h-8 md:before:-translate-y-1/2 md:before:border-l md:before:border-line">
          <span className="text-[12.5px] font-bold text-fg">Experience</span>
          <select name="exp" defaultValue="" className="w-full cursor-pointer appearance-none p-0 text-[15px] text-search-ink outline-none focus-visible:outline-none" style={selectStyle}>
            {EXP.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>

        <button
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

      {showPanel && (
        <div className="anim-in absolute inset-x-0 top-full z-30 mt-3 rounded-3xl border border-line bg-elevated p-4 text-fg shadow-lift md:max-w-md">
          {recent.length > 0 && (
            <div className="mb-3">
              <p className="px-1 text-xs font-bold text-muted">Recent searches</p>
              <ul className="mt-1">
                {recent.map((r) => (
                  <li key={r}>
                    <button type="button" onClick={() => pick(r)} className="flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left text-sm hover:bg-surface-2">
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
              <button key={p} type="button" onClick={() => pick(p)} className="rounded-full border border-line-strong px-3 py-1.5 text-sm font-medium transition hover:border-primary hover:text-primary-text">
                {p}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
