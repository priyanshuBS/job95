"use client";

import { useEffect, useId, useRef, useState } from "react";

const RECENT_KEY = "j95.recent";
const POPULAR = ["SDE 1", "Frontend", "Data analyst", "Product manager", "DevOps", "Java", "Python", "React"];

function readRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 5) : [];
  } catch {
    return [];
  }
}
function writeRecent(list: string[]) {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 5)));
  } catch {
    /* storage blocked */
  }
}

const SearchSvg = ({ className = "h-5 w-5" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" className={className} aria-hidden>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </svg>
);

/**
 * Search field: clear button, "/" shortcut, recent + popular suggestions.
 * A plain GET form underneath, so it still works without JavaScript.
 */
export function SearchBox({
  action,
  defaultQuery = "",
  hidden = [],
  placeholder = "Search role, company or skill",
  size = "md",
  shortcut = false,
}: {
  action: string;
  defaultQuery?: string;
  /** Extra params to keep (active filters). */
  hidden?: Array<[string, string]>;
  placeholder?: string;
  size?: "md" | "lg";
  /** Focus this box when the user presses "/". */
  shortcut?: boolean;
}) {
  const [q, setQ] = useState(defaultQuery);
  const [open, setOpen] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const listId = useId();

  useEffect(() => setRecent(readRecent()), []);

  useEffect(() => {
    if (!shortcut) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === "/" && !e.metaKey && !e.ctrlKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && !t.isContentEditable) {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shortcut]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const run = (term: string) => {
    setQ(term);
    setOpen(false);
    requestAnimationFrame(() => form.current?.requestSubmit());
  };

  const remember = () => {
    const term = q.trim();
    if (!term) return;
    const next = [term, ...readRecent().filter((r) => r.toLowerCase() !== term.toLowerCase())];
    writeRecent(next);
  };

  const big = size === "lg";
  const showPanel = open && !q.trim() && (recent.length > 0 || POPULAR.length > 0);

  return (
    <div ref={box} className="relative">
      <form ref={form} action={action} method="get" role="search" onSubmit={remember}>
        {hidden.map(([k, v]) => (
          <input key={k} type="hidden" name={k} value={v} />
        ))}
        <div
          className={`flex items-center gap-2 rounded-2xl border border-line-strong bg-search-bg p-1.5 shadow-card transition focus-within:border-saffron focus-within:ring-4 focus-within:ring-saffron/20 ${big ? "sm:p-2" : ""}`}
        >
          <label className="relative flex min-w-0 flex-1 items-center">
            <span className="sr-only">Search jobs</span>
            <span className="pointer-events-none absolute left-3 text-search-muted">
              <SearchSvg />
            </span>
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
              placeholder={placeholder}
              className={`w-full min-w-0 rounded-xl border-0 bg-transparent pl-11 pr-10 text-search-ink outline-none placeholder:text-search-muted focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden ${
                big ? "h-12 text-base sm:h-14 sm:text-lg" : "h-11 text-[15px]"
              }`}
              style={{ background: "transparent", border: 0 }}
            />
            {q ? (
              <button
                type="button"
                onClick={() => {
                  setQ("");
                  input.current?.focus();
                }}
                className="absolute right-2 grid h-7 w-7 place-items-center rounded-full text-search-muted hover:bg-black/5 hover:text-search-ink"
                aria-label="Clear search"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden>
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            ) : (
              shortcut && (
                <kbd className="absolute right-2 hidden rounded-md border border-line-strong px-1.5 text-xs font-semibold text-search-muted md:block" aria-hidden>
                  /
                </kbd>
              )
            )}
          </label>
          <button
            type="submit"
            className={`btn-primary inline-flex shrink-0 items-center justify-center gap-2 rounded-xl font-bold transition ${big ? "h-12 px-4 sm:h-14 sm:px-7 sm:text-base" : "h-11 px-4 text-sm"}`}
          >
            <SearchSvg className="h-5 w-5 sm:hidden" />
            <span className="hidden sm:inline">Search</span>
            <span className="sr-only sm:hidden">Search</span>
          </button>
        </div>
      </form>

      {showPanel && (
        <div id={listId} className="absolute inset-x-0 top-full z-30 mt-2 rounded-2xl border border-line bg-elevated p-3 text-left text-fg shadow-lift">
          {recent.length > 0 && (
            <div className="mb-2">
              <div className="flex items-center justify-between px-1">
                <p className="text-xs font-bold text-muted">Recent searches</p>
                <button
                  type="button"
                  onClick={() => {
                    writeRecent([]);
                    setRecent([]);
                  }}
                  className="text-xs font-semibold text-muted hover:text-fg"
                >
                  Clear
                </button>
              </div>
              <ul className="mt-1">
                {recent.map((r) => (
                  <li key={r}>
                    <button type="button" onClick={() => run(r)} className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left text-sm hover:bg-surface-2">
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
              <button key={p} type="button" onClick={() => run(p)} className="rounded-full border border-line-strong px-3 py-1.5 text-sm font-semibold hover:border-saffron hover:text-saffron-text">
                {p}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
