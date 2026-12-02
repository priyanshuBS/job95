import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { SITE_NAME, TAGLINE, siteUrl, telegramBotUrl, telegramChannelUrl } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: `${SITE_NAME} — ${TAGLINE} Fresh tech jobs in India`, template: `%s | ${SITE_NAME}` },
  description:
    "Fresh job openings from startups, product companies, MNCs, YC and recently funded companies hiring in India — pulled straight from employers' own hiring systems several times a day.",
  openGraph: { siteName: SITE_NAME, type: "website", locale: "en_IN" },
  twitter: { card: "summary_large_image" },
  alternates: { canonical: "/" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8fafc" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1120" },
  ],
};

const NAV = [
  { href: "/", label: "Jobs" },
  { href: "/freshers", label: "Freshers" },
  { href: "/remote", label: "Remote" },
  { href: "/funded", label: "Funded" },
  { href: "/about", label: "About" },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const channel = telegramChannelUrl();
  return (
    <html lang="en-IN">
      <body className="min-h-screen font-sans antialiased">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">
          Skip to content
        </a>
        <header className="sticky top-0 z-30 border-b line" style={{ background: "var(--bg)" }}>
          <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
            <Link href="/" className="flex items-center gap-2 font-extrabold tracking-tight text-lg">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-700 text-sm text-white">95</span>
              <span>Job95</span>
            </Link>
            <nav className="hidden gap-1 text-sm sm:flex" aria-label="Main">
              {NAV.map((n) => (
                <Link key={n.href} href={n.href} className="rounded-md px-3 py-1.5 muted hover:text-[var(--text)]">
                  {n.label}
                </Link>
              ))}
            </nav>
            <a
              href={telegramBotUrl()}
              className="ml-auto rounded-lg bg-brand-700 px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-800"
              target="_blank"
              rel="noopener"
            >
              Get alerts on Telegram
            </a>
          </div>
          <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-3 pb-2 text-sm sm:hidden" aria-label="Main mobile">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className="whitespace-nowrap rounded-md px-3 py-1 muted">
                {n.label}
              </Link>
            ))}
          </nav>
        </header>

        <main id="main" className="mx-auto max-w-6xl px-4 py-6">
          {children}
        </main>

        <footer className="mt-16 border-t line">
          <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 text-sm sm:grid-cols-3">
            <div>
              <p className="font-bold">Job95</p>
              <p className="muted mt-1">{TAGLINE} Fresh jobs from employers&apos; own hiring systems — every job links to the official apply page.</p>
            </div>
            <div className="flex flex-col gap-1">
              <Link href="/freshers" className="muted hover:underline">Fresher jobs</Link>
              <Link href="/remote" className="muted hover:underline">Remote jobs</Link>
              <Link href="/city/bengaluru" className="muted hover:underline">Jobs in Bengaluru</Link>
              <Link href="/city/hyderabad" className="muted hover:underline">Jobs in Hyderabad</Link>
              <Link href="/city/pune" className="muted hover:underline">Jobs in Pune</Link>
            </div>
            <div className="flex flex-col gap-1">
              <a href={telegramBotUrl()} className="muted hover:underline" target="_blank" rel="noopener">Telegram bot</a>
              {channel && <a href={channel} className="muted hover:underline" target="_blank" rel="noopener">Telegram channel</a>}
              <Link href="/about" className="muted hover:underline">About</Link>
              <Link href="/privacy" className="muted hover:underline">Privacy</Link>
              <Link href="/terms" className="muted hover:underline">Terms</Link>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
