"use client";

import Link from "next/link";

/** Friendly fallback for unexpected errors (no technical details shown to visitors). */
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="text-3xl font-extrabold tracking-tight">Something went wrong on our side</h1>
      <p className="mt-3 text-muted">Please try again in a moment. If it keeps happening, the jobs are still on their way to Telegram.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={reset} className="btn-primary inline-flex rounded-full px-6 py-3 font-bold">
          Try again
        </button>
        <Link href="/" className="inline-flex rounded-full border border-line-strong px-6 py-3 font-bold hover:border-saffron">
          Go to home
        </Link>
      </div>
    </div>
  );
}
