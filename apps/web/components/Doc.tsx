import { contactEmail } from "@/lib/site";

/** Long-form text pages (privacy, terms): consistent, readable typography and a contact line. */
export function Doc({ title, updated, children }: { eyebrow?: string; title: string; updated?: string; children: React.ReactNode }) {
  const email = contactEmail();
  return (
    <div className="mx-auto max-w-3xl px-4 pt-12 sm:px-6">
      <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">{title}</h1>
      {updated && <p className="mt-3 text-sm text-muted">Last updated {updated}</p>}
      <div className="mt-10 space-y-5 text-[16px] leading-7 text-fg-soft [&_a]:font-semibold [&_a]:text-saffron-text [&_a]:underline [&_code]:rounded [&_code]:bg-surface-2 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:text-[14px] [&_code]:text-fg [&_h2]:pt-4 [&_h2]:text-2xl [&_h2]:font-extrabold [&_h2]:text-fg [&_li]:pl-1 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6 [&_ul]:marker:text-muted">
        {children}
        <h2>Contact</h2>
        {email ? (
          <p>
            Questions, corrections or requests: <a href={`mailto:${email}`}>{email}</a>
          </p>
        ) : (
          <p>
            Questions or requests: message <a href="https://t.me/Job95AlertsBot">@Job95AlertsBot</a> on Telegram.
          </p>
        )}
      </div>
    </div>
  );
}
