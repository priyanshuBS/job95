import type { Metadata } from "next";
import Link from "next/link";
import { TAGLINE, telegramBotUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "About Job95",
  description: "How Job95 finds fresh jobs straight from employers' own hiring systems, fully automatically.",
  alternates: { canonical: "/about" },
};

export default function About() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 py-4 leading-7">
      <h1 className="text-3xl font-extrabold">About Job95</h1>
      <p className="text-lg font-semibold">{TAGLINE}</p>
      <p>
        Most job seekers find openings days after they go live, when hundreds of people have already applied. Job95 checks the official hiring systems of startups,
        product companies, MNCs, Y Combinator companies and recently funded companies several times a day, so you see new jobs within hours.
      </p>
      <h2 className="text-xl font-bold">How it works</h2>
      <ul className="list-disc space-y-2 pl-6">
        <li>We read jobs from employers&apos; own applicant tracking systems (Greenhouse, Lever, Ashby, SmartRecruiters and more). We never scrape job boards.</li>
        <li>Every job links to the company&apos;s official apply page. We never ask you for money, and nobody can pay to post a job here.</li>
        <li>New companies are added automatically from startup lists and daily funding news.</li>
        <li>When a job disappears from the company&apos;s careers page, we mark it closed.</li>
        <li>&quot;Posted Xh ago&quot; is when Job95 first found the job (or the employer&apos;s own date, if that is older). We never fake freshness.</li>
      </ul>
      <h2 className="text-xl font-bold">Get alerts</h2>
      <p>
        <a href={telegramBotUrl()} className="font-semibold text-brand-700 dark:text-emerald-400 underline" target="_blank" rel="noopener">Start the Job95 Telegram bot</a>, pick your role,
        experience and cities, and get matching jobs right after each update, or as a daily digest at 9:00 IST.
      </p>
      <p className="muted text-sm">
        Questions? See our <Link href="/privacy" className="underline">privacy policy</Link> and <Link href="/terms" className="underline">terms</Link>.
      </p>
    </div>
  );
}
