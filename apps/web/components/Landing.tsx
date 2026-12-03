import { JobBrowser } from "./JobBrowser";
import type { ListParams } from "@/lib/queries";
import { telegramBotUrl } from "@/lib/site";

/** SEO landing page: themed header + the regular job browser with a fixed filter. */
export function Landing({
  eyebrow,
  title,
  highlight,
  intro,
  params,
  fixed,
  basePath,
  telegramStart,
}: {
  eyebrow: string;
  title: string;
  /** Word(s) of the title to mark with the lime highlighter. */
  highlight?: string;
  intro: string;
  params: ListParams;
  fixed: Partial<ListParams>;
  basePath: string;
  telegramStart?: string;
}) {
  const parts = highlight && title.includes(highlight) ? title.split(highlight) : null;
  return (
    <>
      <section className="relative overflow-hidden border-b border-line">
        <div className="grid-lines pointer-events-none absolute inset-0 opacity-50 [mask-image:linear-gradient(to_bottom,black,transparent)]" aria-hidden />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 pb-10 pt-10 md:pt-14">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-primary-text">{eyebrow}</p>
          <h1 className="mt-3 max-w-3xl font-display text-4xl font-extrabold leading-[1.02] tracking-tight sm:text-5xl">
            {parts ? (
              <>
                {parts[0]}
                <span className="text-gradient">{highlight}</span>
                {parts[1]}
              </>
            ) : (
              title
            )}
          </h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted">{intro}</p>
          <a
            href={telegramBotUrl(telegramStart)}
            target="_blank"
            rel="noopener"
            className="mt-6 inline-flex rounded-full btn-primary px-5 py-2.5 text-sm font-bold transition hover:opacity-90"
          >
            Get these on Telegram
          </a>
        </div>
      </section>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-8">
        <JobBrowser params={{ ...params, ...fixed }} basePath={basePath} hidden={Object.keys(fixed) as Array<keyof ListParams>} telegramStart={telegramStart} />
      </div>
    </>
  );
}
