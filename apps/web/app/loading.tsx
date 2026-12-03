/** Shown instantly while a page loads (route transitions). */
export default function Loading() {
  return (
    <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6" aria-busy="true" aria-label="Loading">
      <div className="h-10 w-56 skeleton rounded-xl" />
      <div className="mt-6 grid gap-8 lg:grid-cols-[264px_minmax(0,1fr)]">
        <div className="hidden h-96 skeleton rounded-2xl lg:block" />
        <div className="space-y-3">
          <div className="h-14 skeleton rounded-2xl" />
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-36 skeleton rounded-xl border border-line" />
          ))}
        </div>
      </div>
    </div>
  );
}
