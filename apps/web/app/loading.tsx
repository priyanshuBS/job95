/** Shown instantly while a page loads (route transitions). */
export default function Loading() {
  return (
    <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6" aria-busy="true" aria-label="Loading">
      <div className="h-10 w-56 animate-pulse rounded-xl bg-surface-2" />
      <div className="mt-6 grid gap-8 lg:grid-cols-[264px_minmax(0,1fr)]">
        <div className="hidden h-96 animate-pulse rounded-2xl bg-surface lg:block" />
        <div className="space-y-3">
          <div className="h-14 animate-pulse rounded-2xl bg-surface" />
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-36 animate-pulse rounded-2xl border border-line bg-surface" />
          ))}
        </div>
      </div>
    </div>
  );
}
