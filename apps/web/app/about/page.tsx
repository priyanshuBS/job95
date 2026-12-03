import type { Metadata } from "next";
import Link from "next/link";
import { BellIcon, BoltIcon, ClockIcon, SearchIcon, ShieldIcon } from "@/components/Icons";
import { telegramBotUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "How Job95 works",
  description: "How Job95 finds fresh jobs straight from employers' own hiring systems, fully automatically, and why that helps you apply early.",
  alternates: { canonical: "/about" },
};

const STEPS = [
  {
    icon: <SearchIcon className="h-5 w-5" />,
    title: "We watch employers directly",
    body: "Every few hours we check the official hiring systems (Greenhouse, Lever, Ashby, SmartRecruiters…) of hundreds of startups, product companies and MNCs hiring in India.",
  },
  {
    icon: <BoltIcon className="h-5 w-5" />,
    title: "New jobs show up within hours",
    body: "When a role appears, we tag it (experience, city, role type, salary if listed) and publish it here and on Telegram. No middlemen, no reposts, no waiting for a job board to catch up.",
  },
  {
    icon: <BellIcon className="h-5 w-5" />,
    title: "You apply while it's quiet",
    body: "Recruiters often read applications in the order they arrive. Seeing a job on day one, not day ten, puts you near the top of that pile.",
  },
];

const PROMISES = [
  { icon: <ShieldIcon className="h-4 w-4" />, text: "Every job links to the company's official apply page." },
  { icon: <ShieldIcon className="h-4 w-4" />, text: "We never ask you for money, and nobody can pay to post a job here." },
  { icon: <ClockIcon className="h-4 w-4" />, text: "“Found 2h ago” is real. If the employer posted it earlier, we show their date instead." },
  { icon: <ClockIcon className="h-4 w-4" />, text: "When a job disappears from the company's site, we mark it closed." },
];

export default function About() {
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-12">
      <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-muted">How it works</p>
      <h1 className="mt-3 max-w-3xl font-display text-4xl font-extrabold leading-[1.02] tracking-tight sm:text-6xl">
        Most people find a job a week late. <span className="text-gradient">You won&apos;t.</span>
      </h1>
      <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted">
        Job95 is a fully automatic job radar for India. No recruiters, no listing fees, no spam: just fresh openings from companies&apos; own systems.
      </p>

      <ol className="mt-12 grid gap-4 md:grid-cols-3">
        {STEPS.map((s, i) => (
          <li key={s.title} className="relative rounded-2xl border border-line bg-surface p-6">
            <span className="font-mono text-5xl font-bold text-line-strong" aria-hidden>
              0{i + 1}
            </span>
            <span className="absolute right-5 top-6 grid h-10 w-10 place-items-center rounded-xl bg-fresh text-fresh-ink">{s.icon}</span>
            <h2 className="mt-4 font-display text-xl font-bold">{s.title}</h2>
            <p className="mt-2 text-sm leading-6 text-muted">{s.body}</p>
          </li>
        ))}
      </ol>

      <section className="mt-12 grid gap-8 rounded-3xl border border-line bg-elevated p-7 text-fg md:grid-cols-2 md:p-10" aria-labelledby="promise-h">
        <div>
          <h2 id="promise-h" className="font-display text-3xl font-extrabold tracking-tight">Our promises</h2>
          <p className="mt-3 text-muted">Fake listings and &ldquo;registration fees&rdquo; hurt job seekers. Job95 is built so they can&apos;t happen here.</p>
          <a href={telegramBotUrl()} target="_blank" rel="noopener" className="mt-6 inline-flex rounded-full bg-fresh px-5 py-2.5 text-sm font-bold text-fresh-ink">
            Start the Telegram bot
          </a>
        </div>
        <ul className="space-y-4">
          {PROMISES.map((p) => (
            <li key={p.text} className="flex gap-3">
              <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary-text">{p.icon}</span>
              <span className="leading-6 opacity-90">{p.text}</span>
            </li>
          ))}
        </ul>
      </section>

      <p className="mt-10 text-sm text-muted">
        Read our <Link href="/privacy" className="font-semibold text-fg underline underline-offset-4">privacy policy</Link> and{" "}
        <Link href="/terms" className="font-semibold text-fg underline underline-offset-4">terms</Link>.
      </p>
    </div>
  );
}
