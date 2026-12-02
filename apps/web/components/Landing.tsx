import { JobBrowser } from "./JobBrowser";
import type { ListParams } from "@/lib/queries";
import { telegramBotUrl } from "@/lib/site";

/** SEO landing page: fixed filter + intro copy + the regular job browser. */
export function Landing({
  title,
  intro,
  params,
  fixed,
  basePath,
  telegramStart,
}: {
  title: string;
  intro: string;
  params: ListParams;
  fixed: Partial<ListParams>;
  basePath: string;
  telegramStart?: string;
}) {
  return (
    <>
      <section className="py-4">
        <h1 className="text-3xl font-extrabold tracking-tight">{title}</h1>
        <p className="muted mt-2 max-w-3xl">{intro}</p>
        <a href={telegramBotUrl(telegramStart)} target="_blank" rel="noopener" className="mt-4 inline-block rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800">
          Get these jobs on Telegram
        </a>
      </section>
      <JobBrowser params={{ ...params, ...fixed }} basePath={basePath} hidden={Object.keys(fixed) as Array<keyof ListParams>} telegramStart={telegramStart} />
    </>
  );
}
