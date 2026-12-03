"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";

type Event = { t: "pageview" | "apply" | "save" | "share"; p: string; r?: string; s?: string; q?: string };

/** Fire-and-forget event to our own /api/track (no cookies, no third parties). */
export function track(e: Event) {
  try {
    const body = JSON.stringify(e);
    if (navigator.sendBeacon) navigator.sendBeacon("/api/track", new Blob([body], { type: "application/json" }));
    else fetch("/api/track", { method: "POST", body, keepalive: true, headers: { "Content-Type": "application/json" } }).catch(() => {});
  } catch {
    /* ignore */
  }
}

/** Page views on every route change + delegated clicks on [data-track] links (Apply, share). */
export function Tracker() {
  const path = usePathname();
  const params = useSearchParams();
  const q = params.get("q") ?? undefined;

  useEffect(() => {
    if (!path || path.startsWith("/admin")) return;
    track({ t: "pageview", p: path, r: document.referrer || undefined, q });
  }, [path, q]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest<HTMLElement>("[data-track]");
      if (!a) return;
      const t = a.dataset.track as Event["t"];
      if (t === "apply" || t === "share") track({ t, p: location.pathname, s: a.dataset.slug });
    };
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);

  return null;
}
