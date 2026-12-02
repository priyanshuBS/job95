import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Inter, JetBrains_Mono } from "next/font/google";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { SITE_NAME, TAGLINE, siteUrl, telegramBotUrl, telegramChannelUrl } from "@/lib/site";
import "./globals.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", display: "swap", weight: ["600", "700", "800"] });
const sans = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", display: "swap", weight: ["500", "700"] });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: `${SITE_NAME}: ${TAGLINE} Fresh tech jobs in India`, template: `%s · ${SITE_NAME}` },
  description:
    "Fresh job openings from startups, product companies, MNCs, YC and recently funded companies hiring in India, pulled straight from employers' own hiring systems several times a day.",
  openGraph: { siteName: SITE_NAME, type: "website", locale: "en_IN" },
  twitter: { card: "summary_large_image" },
  alternates: { canonical: "/" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f4ee" },
    { media: "(prefers-color-scheme: dark)", color: "#0c0e11" },
  ],
};

const NAV = [
  { href: "/", label: "Latest" },
  { href: "/freshers", label: "Freshers" },
  { href: "/remote", label: "Remote" },
  { href: "/funded", label: "Funded" },
  { href: "/about", label: "How it works" },
];

function TelegramIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M21.9 4.6 18.7 19.7c-.2 1.1-.9 1.3-1.8.8l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.4-5 9.1-8.2c.4-.4-.1-.6-.6-.2L6.3 13.4l-4.8-1.5c-1-.3-1.1-1 .2-1.5L20.5 3.1c.9-.3 1.7.2 1.4 1.5Z" />
    </svg>
  );
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const channel = telegramChannelUrl();
  return (
    <html lang="en-IN" className={`${display.variable} ${sans.variable} ${mono.variable}`}>
      <body className="min-h-screen bg-paper font-sans text-ink antialiased">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2">
          Skip to content
        </a>

        <header className="sticky top-0 z-40 border-b border-line bg-paper/95">
          <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4">
            <Logo />
            <nav className="hidden items-center gap-1 text-sm font-medium md:flex" aria-label="Main">
              {NAV.map((n) => (
                <Link key={n.href} href={n.href} className="rounded-full px-3 py-1.5 text-muted transition hover:bg-surface hover:text-ink">
                  {n.label}
                </Link>
              ))}
            </nav>
            <a
              href={telegramBotUrl()}
              target="_blank"
              rel="noopener"
              className="ml-auto inline-flex items-center gap-2 rounded-full bg-btn px-4 py-2 text-sm font-semibold text-btn-ink transition hover:opacity-90"
            >
              <TelegramIcon />
              <span className="hidden sm:inline">Get job alerts</span>
              <span className="sm:hidden">Alerts</span>
            </a>
          </div>
          <nav className="no-scrollbar mx-auto flex max-w-6xl gap-1 overflow-x-auto px-3 pb-2 text-sm font-medium md:hidden" aria-label="Main mobile">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className="whitespace-nowrap rounded-full px-3 py-1 text-muted">
                {n.label}
              </Link>
            ))}
          </nav>
        </header>

        <main id="main">{children}</main>

        <footer className="mt-24 border-t border-line">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
            <div>
              <Logo />
              <p className="mt-4 max-w-xs text-sm leading-6 text-muted">
                {TAGLINE} Fresh openings from employers&apos; own hiring systems. Every job links to the official apply page, and we never ask you for money.
              </p>
              <a
                href={telegramBotUrl()}
                target="_blank"
                rel="noopener"
                className="mt-5 inline-flex items-center gap-2 rounded-full border border-line-strong px-4 py-2 text-sm font-semibold transition hover:bg-surface"
              >
                <TelegramIcon /> @Job95AlertsBot
              </a>
            </div>
            <FooterCol title="Browse">
              <FooterLink href="/">Latest jobs</FooterLink>
              <FooterLink href="/freshers">Fresher jobs</FooterLink>
              <FooterLink href="/remote">Remote jobs</FooterLink>
              <FooterLink href="/funded">Funded startups</FooterLink>
            </FooterCol>
            <FooterCol title="Cities">
              <FooterLink href="/city/bengaluru">Bengaluru</FooterLink>
              <FooterLink href="/city/hyderabad">Hyderabad</FooterLink>
              <FooterLink href="/city/pune">Pune</FooterLink>
              <FooterLink href="/city/ncr">Delhi NCR</FooterLink>
              <FooterLink href="/city/mumbai">Mumbai</FooterLink>
              <FooterLink href="/city/chennai">Chennai</FooterLink>
            </FooterCol>
            <FooterCol title="Job95">
              <FooterLink href="/about">How it works</FooterLink>
              {channel && (
                <a href={channel} target="_blank" rel="noopener" className="text-muted transition hover:text-ink">
                  Telegram channel
                </a>
              )}
              <FooterLink href="/privacy">Privacy</FooterLink>
              <FooterLink href="/terms">Terms</FooterLink>
            </FooterCol>
          </div>
          <div className="border-t border-line">
            <p className="mx-auto max-w-6xl px-4 py-5 font-mono text-xs text-muted">Made in India · Updated every few hours · © {new Date().getFullYear()} Job95</p>
          </div>
        </footer>
      </body>
    </html>
  );
}

function FooterCol({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="font-mono text-xs font-bold uppercase tracking-widest text-muted">{title}</p>
      <div className="mt-4 flex flex-col gap-2.5 text-sm">{children}</div>
    </div>
  );
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="text-muted transition hover:text-ink">
      {children}
    </Link>
  );
}
