import { JobBrowser } from "./JobBrowser";
import { TelegramIcon } from "./Icons";
import type { ListParams } from "@/lib/queries";
import { telegramBotUrl } from "@/lib/site";

/** SEO landing page: indigo banner + the regular job browser with a fixed filter. */
export function Landing({
  title,
  highlight,
  intro,
  params,
  fixed,
  basePath,
  telegramStart,
  children,
}: {
  eyebrow?: string;
  title: string;
  /** Part of the title shown in accent. */
  highlight?: string;
  intro: string;
  params: ListParams;
  fixed: Partial<ListParams>;
  basePath: string;
  telegramStart?: string;
  /** Extra content under the intro (e.g. level tabs). */
  children?: React.ReactNode;
}) {
  const parts = highlight && title.includes(highlight) ? title.split(highlight) : null;
  return (
    <>
      <section className="hero-band border-b border-line">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
          <h1 className="max-w-3xl text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl">
            {parts ? (
              <>
                {parts[0]}
                <span className="text-hero-accent">{highlight}</span>
                {parts[1]}
              </>
            ) : (
              title
            )}
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-hero-muted sm:text-lg">{intro}</p>
          <a href={telegramBotUrl(telegramStart)} target="_blank" rel="noopener noreferrer" className="btn-primary mt-6 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold">
            <TelegramIcon /> Get these jobs on Telegram
          </a>
          {children}
        </div>
      </section>
      <div className="mx-auto max-w-7xl px-4 pt-10 sm:px-6">
        <JobBrowser params={{ ...params, ...fixed }} basePath={basePath} hidden={Object.keys(fixed) as Array<keyof ListParams>} telegramStart={telegramStart} />
      </div>
    </>
  );
}
