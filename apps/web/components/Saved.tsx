"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { track } from "./Tracker";

/* Saved jobs live in this browser only (no account needed). */

const KEY = "j95.saved";
const EVENT = "j95:saved";
const MAX = 100;

export function readSaved(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string" && /^[a-z0-9-]{3,120}$/.test(x)).slice(0, MAX) : [];
  } catch {
    return [];
  }
}

export function writeSaved(list: string[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)));
  } catch {
    /* storage blocked: saving just won't persist */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function useSaved(): string[] {
  const [saved, setSaved] = useState<string[]>([]);
  useEffect(() => {
    const sync = () => setSaved(readSaved());
    sync();
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return saved;
}

/** Bookmark toggle shown on job cards and job pages. */
export function SaveButton({ slug, title, variant = "icon" }: { slug: string; title: string; variant?: "icon" | "full" }) {
  const saved = useSaved();
  const on = saved.includes(slug);
  const toggle = () => {
    if (!on) track({ t: "save", p: location.pathname, s: slug });
    writeSaved(on ? readSaved().filter((s) => s !== slug) : [slug, ...readSaved().filter((s) => s !== slug)]);
  };
  const icon = (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth={2} strokeLinejoin="round" aria-hidden>
      <path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4.5L5 21V4a1 1 0 0 1 1-1Z" />
    </svg>
  );
  if (variant === "full") {
    return (
      <button
        type="button"
        onClick={toggle}
        aria-pressed={on}
        className={`inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-bold transition ${on ? "border-accent bg-accent-soft text-accent-text" : "border-line-strong hover:border-accent"}`}
      >
        {icon} {on ? "Saved" : "Save job"}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={on}
      aria-label={on ? `Remove ${title} from saved jobs` : `Save ${title}`}
      title={on ? "Saved" : "Save for later"}
      className={`relative z-10 grid h-9 w-9 place-items-center rounded-full transition ${on ? "text-accent-text" : "text-muted hover:bg-surface-2 hover:text-fg"}`}
    >
      {icon}
    </button>
  );
}

/** Header link with a live count. */
export function SavedLink() {
  const n = useSaved().length;
  return (
    <Link
      href="/saved"
      className="relative grid h-10 w-10 place-items-center rounded-full border border-line-strong text-fg-soft transition hover:border-accent hover:text-fg"
      aria-label={n ? `Saved jobs (${n})` : "Saved jobs"}
      title="Saved jobs"
    >
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" aria-hidden>
        <path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4.5L5 21V4a1 1 0 0 1 1-1Z" />
      </svg>
      {n > 0 && (
        <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-[11px] font-bold tabular-nums text-[#1a1206]">{n > 99 ? "99+" : n}</span>
      )}
    </Link>
  );
}

/** Floating "back to top" after scrolling a while. */
export function BackToTop() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 1200);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  if (!show) return null;
  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}
      className="fixed bottom-24 right-4 z-30 grid h-11 w-11 place-items-center rounded-full border border-line-strong bg-elevated text-fg shadow-lift transition hover:border-accent lg:bottom-6"
      aria-label="Back to top"
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M12 19V5M5 12l7-7 7 7" />
      </svg>
    </button>
  );
}

/** Copy link + native share (where supported). WhatsApp share is a plain link rendered by the page. */
export function CopyShare({ url, title }: { url: string; title: string }) {
  const [copied, setCopied] = useState(false);
  const [canShare, setCanShare] = useState(false);
  useEffect(() => setCanShare(typeof navigator !== "undefined" && "share" in navigator), []);
  return (
    <>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
          } catch {
            /* clipboard blocked */
          }
        }}
        className="inline-flex items-center gap-2 rounded-full border border-line-strong px-4 py-2.5 text-sm font-bold transition hover:border-accent"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <rect x="9" y="9" width="12" height="12" rx="2" />
          <path d="M5 15V5a2 2 0 0 1 2-2h10" />
        </svg>
        <span aria-live="polite">{copied ? "Link copied" : "Copy link"}</span>
      </button>
      {canShare && (
        <button
          type="button"
          onClick={() => navigator.share({ title, url }).catch(() => {})}
          className="inline-flex items-center gap-2 rounded-full border border-line-strong px-4 py-2.5 text-sm font-bold transition hover:border-accent md:hidden"
        >
          Share
        </button>
      )}
    </>
  );
}
