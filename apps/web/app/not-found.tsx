import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <p className="font-mono text-7xl font-bold text-line-strong">404</p>
      <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight">This page has moved on</h1>
      <p className="mt-3 text-muted">The link may be broken, or the job was removed. Plenty of fresh ones are waiting, though.</p>
      <Link href="/" className="mt-8 inline-flex rounded-full bg-btn px-6 py-3 font-bold text-btn-ink">
        See the latest jobs
      </Link>
    </div>
  );
}
