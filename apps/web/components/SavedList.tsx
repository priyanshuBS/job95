"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { readSaved, useSaved, writeSaved } from "./Saved";

type SavedJob = {
  slug: string;
  status: string;
  title: string;
  logoUrl: string | null;
  snippet: string | null;
  skills: string[];
  company: { name: string; slug: string };
  display: { location: string; experience: string | null; salary: string | null };
  postedAt: string;
  applyUrl: string;
};

function ago(iso: string): string {
  const h = (Date.now() - new Date(iso).getTime()) / 3_600_000;
  if (h < 1) return "just now";
  if (h < 24) return `${Math.round(h)}h ago`;
  const d = Math.round(h / 24);
  return d < 30 ? `${d}d ago` : `${Math.round(d / 30)}mo ago`;
}

export function SavedList() {
  const saved = useSaved();
  const [jobs, setJobs] = useState<SavedJob[] | null>(null);
  const [error, setError] = useState(false);
  const key = saved.join(",");

  useEffect(() => {
    const slugs = readSaved();
    if (!slugs.length) {
      setJobs([]);
      return;
    }
    const ctl = new AbortController();
    fetch(`/api/jobs?slugs=${encodeURIComponent(slugs.join(","))}`, { signal: ctl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { jobs: SavedJob[] }) => {
        setJobs(d.jobs);
        setError(false);
      })
      .catch((e) => {
        if ((e as Error).name !== "AbortError") setError(true);
      });
    return () => ctl.abort();
  }, [key]);

  if (error) return <p className="rounded-2xl border border-line bg-surface p-6 text-muted">We couldn&apos;t load your saved jobs right now. Please try again in a moment.</p>;
  if (jobs === null)
    return (
      <div className="space-y-3" aria-busy="true" aria-label="Loading saved jobs">
        {[0, 1, 2].map((i) => (
          <div key={i} className="skeleton h-32 rounded-xl border border-line" />
        ))}
      </div>
    );
  if (!jobs.length)
    return (
      <div className="rounded-2xl border border-dashed border-line-strong bg-surface px-6 py-14 text-center">
        <p className="text-2xl font-bold">No saved jobs yet</p>
        <p className="mx-auto mt-2 max-w-md text-muted">Tap the bookmark on any job to keep it here. Saved jobs stay on this device; no account needed.</p>
        <Link href="/" className="btn-primary mt-6 inline-flex rounded-full px-6 py-3 font-bold">
          Browse jobs
        </Link>
      </div>
    );

  return (
    <div className="space-y-3">
      {jobs.map((j) => {
        const closed = j.status === "closed";
        return (
          <article key={j.slug} className={`rounded-[20px] border border-line bg-surface p-4 shadow-card sm:p-5 ${closed ? "opacity-70" : ""}`}>
            <div className="flex gap-4">
              {j.logoUrl ? (
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-line bg-white">
                  <img src={j.logoUrl} alt="" width={26} height={26} loading="lazy" referrerPolicy="no-referrer" />
                </span>
              ) : (
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-surface-2 font-bold">{j.company.name.slice(0, 1)}</span>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-[17px] font-bold leading-snug">
                      <Link href={`/jobs/${j.slug}`} className="hover:underline hover:decoration-accent hover:decoration-2 hover:underline-offset-4">
                        {j.title}
                      </Link>
                    </h2>
                    <p className="text-sm text-muted">
                      <Link href={`/companies/${j.company.slug}`} className="font-semibold text-fg-soft hover:text-accent-text">
                        {j.company.name}
                      </Link>{" "}
                      · {j.display.location}
                      {j.display.experience ? ` · ${j.display.experience}` : ""}
                      {j.display.salary ? ` · ${j.display.salary}` : ""}
                    </p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${closed ? "bg-hot-soft text-hot-text" : "bg-surface-2 text-muted"}`}>
                    {closed ? "Closed" : ago(j.postedAt)}
                  </span>
                </div>
                {j.snippet && <p className="mt-2 line-clamp-2 text-sm text-muted">{j.snippet}</p>}
                <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => writeSaved(readSaved().filter((s) => s !== j.slug))}
                    className="rounded-full px-3 py-1.5 text-[13px] font-bold text-muted hover:text-fg"
                  >
                    Remove
                  </button>
                  {!closed && (
                    <a href={j.applyUrl} data-track="apply" data-slug={j.slug} target="_blank" rel="noopener noreferrer nofollow" className="btn-primary inline-flex rounded-full px-4 py-1.5 text-[13px] font-bold">
                      Apply ↗
                    </a>
                  )}
                </div>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
