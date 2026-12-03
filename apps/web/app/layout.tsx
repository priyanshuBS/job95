import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, DM_Sans } from "next/font/google";
import { Suspense } from "react";
import Link from "next/link";
import { TelegramIcon } from "@/components/Icons";
import { Logo } from "@/components/Logo";
import { BackToTop, SavedLink } from "@/components/Saved";
import { THEME_INIT_SCRIPT, ThemeToggle } from "@/components/ThemeToggle";
import { Tracker } from "@/components/Tracker";
import { FEATURES, SITE_NAME, TAGLINE, contactEmail, siteUrl, telegramBotUrl, telegramChannelUrl } from "@/lib/site";
import "./globals.css";

const head = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-head", display: "swap", weight: ["600", "700", "800"] });
const body = DM_Sans({ subsets: ["latin"], variable: "--font-body", display: "swap", weight: ["400", "500", "600", "700"] });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: `${SITE_NAME}: fresh tech jobs in India, ${TAGLINE.toLowerCase()}`, template: `%s · ${SITE_NAME}` },
  description:
    "Fresh job openings from startups, product companies and MNCs hiring in India, collected from employers' own career pages several times a day. Every job links to the official apply page.",
  openGraph: { siteName: SITE_NAME, type: "website", locale: "en_IN" },
  twitter: { card: "summary_large_image" },
  alternates: { canonical: "/" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbf7f2" },
    { media: "(prefers-color-scheme: dark)", color: "#1a1512" },
  ],
};

const NAV = [
  { href: "/", label: "Jobs" },
  { href: "/freshers", label: "Freshers" },
  { href: "/remote", label: "Remote" },
  ...(FEATURES.funded ? [{ href: "/funded", label: "Funded" }] : []),
  { href: "/about", label: "How it works" },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const channel = telegramChannelUrl();
  const email = contactEmail();
  return (
    <html lang="en-IN" className={`${head.variable} ${body.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen font-sans text-fg antialiased">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2">
          Skip to content
        </a>

        <header className="sticky top-0 z-40 border-b border-line bg-header backdrop-blur-xl backdrop-saturate-150">
          <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:px-6">
            <Logo />
            <nav className="hidden items-center gap-1 text-[15px] font-medium md:flex" aria-label="Main">
              {NAV.map((n) => (
                <Link key={n.href} href={n.href} className="rounded-full px-3.5 py-2 text-fg-soft transition hover:bg-surface-2 hover:text-fg aria-[current=page]:bg-surface-2 aria-[current=page]:text-fg">
                  {n.label}
                </Link>
              ))}
            </nav>
            <div className="ml-auto flex items-center gap-2">
              <SavedLink />
              <ThemeToggle />
              <a href={telegramBotUrl()} target="_blank" rel="noopener noreferrer" className="btn-primary inline-flex h-10 items-center gap-2 px-4 text-sm font-semibold transition">
                <TelegramIcon />
                <span className="hidden sm:inline">Get job alerts</span>
                <span className="sm:hidden">Alerts</span>
              </a>
            </div>
          </div>
          <nav className="no-scrollbar mx-auto flex max-w-7xl gap-1 overflow-x-auto px-3 pb-2 text-sm font-semibold md:hidden" aria-label="Main mobile">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className="whitespace-nowrap rounded-full px-3 py-1.5 text-fg-soft hover:text-fg">
                {n.label}
              </Link>
            ))}
          </nav>
        </header>

        <main id="main">{children}</main>
        <BackToTop />
        <Suspense fallback={null}>
          <Tracker />
        </Suspense>

        <footer className="mt-24 border-t border-line bg-bg-2">
          <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
            <div>
              <Logo />
              <p className="mt-4 max-w-sm text-sm leading-6 text-muted">
                {TAGLINE} Fresh openings from employers&apos; own career pages, updated several times a day. Every job links to the official apply page. Job95 is free and
                never asks you for money.
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                <a href={telegramBotUrl()} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface px-4 py-2 text-sm font-semibold hover:border-accent">
                  <TelegramIcon /> Alerts bot
                </a>
                {channel && (
                  <a href={channel} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface px-4 py-2 text-sm font-semibold hover:border-accent">
                    <TelegramIcon /> Telegram channel
                  </a>
                )}
              </div>
            </div>
            <FooterCol title="Browse">
              <FooterLink href="/">Latest jobs</FooterLink>
              <FooterLink href="/freshers">Fresher jobs</FooterLink>
              <FooterLink href="/remote">Remote jobs</FooterLink>
              {FEATURES.funded && <FooterLink href="/funded">Funded startups</FooterLink>}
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
              <FooterLink href="/privacy">Privacy policy</FooterLink>
              <FooterLink href="/terms">Terms of use</FooterLink>
              {email && (
                <a href={`mailto:${email}`} className="text-fg-soft transition hover:text-accent-text">
                  Contact
                </a>
              )}
            </FooterCol>
          </div>
          <div className="border-t border-line">
            <p className="mx-auto max-w-7xl px-4 py-5 text-[13px] text-muted sm:px-6">© {new Date().getFullYear()} Job95. Company names and logos belong to their owners.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}

function FooterCol({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-sm font-bold text-fg">{title}</p>
      <div className="mt-4 flex flex-col gap-2.5 text-sm">{children}</div>
    </div>
  );
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="text-fg-soft transition hover:text-accent-text">
      {children}
    </Link>
  );
}
