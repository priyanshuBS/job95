import type { Metadata } from "next";
import Link from "next/link";
import { EXP_LEVEL_LABEL, type ExpFilter } from "@job95/db/levels";
import { Landing } from "@/components/Landing";
import { getHomeCounts, parseParams } from "@/lib/queries";

export const metadata: Metadata = {
  title: "Jobs for 0–4 years experience in India: freshers, 1–2 and 3–4 years",
  description:
    "Early-career tech jobs in India for freshers and people with 1, 2, 3 or 4 years of experience, at top startups, product companies and MNCs. New openings every day.",
  alternates: { canonical: "/early-career" },
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const TABS: ExpFilter[] = ["early", "fresher", "0-1", "1-2", "2-3", "3-4"];
const EARLY_SET = new Set<string>(TABS);

export default async function EarlyCareer({ searchParams }: Props) {
  const params = parseParams(await searchParams);
  // Only early-career levels belong on this page; anything else falls back to "0–4 yrs".
  const exp = params.exp && EARLY_SET.has(params.exp) ? params.exp : "early";
  const { levels } = await getHomeCounts();
  const nf = new Intl.NumberFormat("en-IN");
  return (
    <Landing
      title="Jobs for freshers and 0–4 years experience"
      highlight="0–4 years"
      intro="Pick your experience and see roles that fit it: new-grad, 0–1, 1–2, 2–3 and 3–4 years. These are the roles most people are looking for, and applying in the first few days gets you noticed."
      params={params}
      fixed={{ exp }}
      basePath="/early-career"
      telegramStart="junior"
    >
      <nav aria-label="Experience" className="no-scrollbar -mx-4 mt-7 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        {TABS.map((t) => {
          const on = t === exp;
          const n = levels[t as keyof typeof levels];
          return (
            <Link
              key={t}
              href={t === "early" ? "/early-career" : `/early-career?exp=${t}`}
              aria-current={on ? "page" : undefined}
              className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition ${
                on ? "border-primary bg-primary text-white" : "border-line bg-surface text-fg hover:border-line-strong"
              }`}
            >
              {t === "early" ? "All 0–4 yrs" : EXP_LEVEL_LABEL[t]}
              {n !== undefined && <span className={`text-xs tabular-nums ${on ? "text-white/80" : "text-muted"}`}>{nf.format(n)}</span>}
            </Link>
          );
        })}
      </nav>
    </Landing>
  );
}
