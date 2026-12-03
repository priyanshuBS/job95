/** Long-form text pages (privacy, terms): consistent, readable typography. */
export function Doc({ eyebrow, title, updated, children }: { eyebrow: string; title: string; updated?: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-4 pt-12">
      <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-primary-text">{eyebrow}</p>
      <h1 className="mt-3 font-display text-4xl font-extrabold tracking-tight sm:text-5xl">{title}</h1>
      {updated && <p className="mt-3 font-mono text-xs text-muted">Last updated: {updated}</p>}
      <div className="mt-10 space-y-5 text-[16px] leading-7 text-fg-soft [&_code]:rounded [&_code]:bg-surface-2 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[13px] [&_code]:text-fg [&_h2]:pt-4 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:text-fg [&_li]:pl-1 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6 [&_ul]:marker:text-muted">
        {children}
      </div>
    </div>
  );
}
