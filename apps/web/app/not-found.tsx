import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <p className="text-7xl font-extrabold tabular-nums text-saffron">404</p>
      <h1 className="mt-4 text-3xl font-extrabold tracking-tight">We couldn&apos;t find that page</h1>
      <p className="mt-3 text-muted">The link may be broken, or the job may have been removed by the employer.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/" className="btn-primary inline-flex rounded-full px-6 py-3 font-bold">
          See the latest jobs
        </Link>
        <Link href="/freshers" className="inline-flex rounded-full border border-line-strong px-6 py-3 font-bold hover:border-saffron">
          Fresher jobs
        </Link>
      </div>
    </div>
  );
}
