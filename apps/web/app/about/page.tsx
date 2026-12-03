import type { Metadata } from "next";
import Link from "next/link";
import { BellIcon, ClockIcon, SearchIcon, ShieldIcon, TelegramIcon } from "@/components/Icons";
import { getCounters } from "@/lib/queries";
import { telegramBotUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "How Job95 works",
  description: "How Job95 finds fresh jobs from employers' own career pages, and why seeing a job early helps you get noticed.",
  alternates: { canonical: "/about" },
};

export const revalidate = 3600;

export default async function About() {
  const { companies } = await getCounters();
  const nf = new Intl.NumberFormat("en-IN");
  const steps = [
    {
      icon: <SearchIcon className="h-5 w-5" />,
      title: "We check career pages for you",
      body: `Several times a day, Job95 checks the official career pages of ${nf.format(companies)}+ startups, product companies and MNCs hiring in India.`,
    },
    {
      icon: <ClockIcon className="h-5 w-5" />,
      title: "New jobs appear within hours",
      body: "Each new opening is tagged with experience, city, role and salary (when the employer shares it) and shown here and on Telegram.",
    },
    {
      icon: <BellIcon className="h-5 w-5" />,
      title: "You apply early",
      body: "Seeing a job on its first day, not a week later, gives your application a better chance of being read.",
    },
  ];
  const promises = [
    "Every job links to the employer's official apply page.",
    "Job95 is free. We never ask job seekers for money, and employers can't pay to post here.",
    "We only list jobs from employers' own career pages, never from other job boards.",
    "When a job disappears from the employer's site, we mark it closed.",
  ];

  return (
    <div>
      <section className="hero-band on-navy border-b border-white/10 px-4 py-12 sm:px-6">
        <div className="anim-in mx-auto max-w-7xl">
        <h1 className="max-w-3xl text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl">
          Most people see a job after hundreds have applied. <span className="text-hero-accent">Job95 shows it first.</span>
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-hero-muted">An automatic job finder for India: fresh openings, straight from employers, with no middlemen.</p>
        </div>
      </section>
      <div className="mx-auto max-w-7xl px-4 sm:px-6">

      <ol className="mt-10 grid gap-4 md:grid-cols-3">
        {steps.map((s) => (
          <li key={s.title} className="rounded-2xl border border-line bg-surface p-6 shadow-card">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-accent-soft text-accent-text">{s.icon}</span>
            <h2 className="mt-4 text-xl font-bold">{s.title}</h2>
            <p className="mt-2 leading-7 text-muted">{s.body}</p>
          </li>
        ))}
      </ol>

      <section className="mt-10 grid gap-8 rounded-2xl border border-line bg-surface p-7 shadow-card md:grid-cols-2 md:p-10" aria-labelledby="promise-h">
        <div>
          <h2 id="promise-h" className="text-3xl font-bold tracking-tight">Our promises to job seekers</h2>
          <p className="mt-3 text-muted">Fake listings and &ldquo;registration fees&rdquo; hurt people looking for work. Job95 is built so they can&apos;t appear here.</p>
          <a href={telegramBotUrl()} target="_blank" rel="noopener noreferrer" className="btn-primary mt-6 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold">
            <TelegramIcon /> Get job alerts on Telegram
          </a>
        </div>
        <ul className="space-y-4">
          {promises.map((p) => (
            <li key={p} className="flex gap-3">
              <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-fresh-soft text-fresh-text">
                <ShieldIcon className="h-4 w-4" />
              </span>
              <span className="leading-7 text-fg-soft">{p}</span>
            </li>
          ))}
        </ul>
      </section>

      <p className="mt-10 text-sm text-muted">
        Read our{" "}
        <Link href="/privacy" className="font-semibold text-fg underline underline-offset-4">
          privacy policy
        </Link>{" "}
        and{" "}
        <Link href="/terms" className="font-semibold text-fg underline underline-offset-4">
          terms of use
        </Link>
        .
      </p>
      </div>
    </div>
  );
}
