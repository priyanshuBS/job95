import Link from "next/link";

export default function NotFound() {
  return (
    <div className="py-20 text-center">
      <h1 className="text-3xl font-extrabold">Page not found</h1>
      <p className="muted mt-2">This page doesn&apos;t exist, or the job has been removed.</p>
      <Link href="/" className="mt-6 inline-block rounded-lg bg-brand-700 px-5 py-2.5 font-semibold text-white">
        Browse fresh jobs
      </Link>
    </div>
  );
}
