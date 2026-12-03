import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans, Sora } from "next/font/google";
import Link from "next/link";
import { TelegramIcon } from "@/components/Icons";
import { Logo } from "@/components/Logo";
import { THEME_INIT_SCRIPT, ThemeToggle } from "@/components/ThemeToggle";
import { SITE_NAME, TAGLINE, siteUrl, telegramBotUrl, telegramChannelUrl } from "@/lib/site";
import "./globals.css";

const display = Sora({ subsets: ["latin"], variable: "--font-sora", display: "swap", weight: ["600", "700", "800"] });
const sans = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap", weight: ["400", "500", "600", "700"] });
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
    { media: "(prefers-color-scheme: light)", color: "#f6f6fb" },
    { media: "(prefers-color-scheme: dark)", color: "#07080e" },
  ],
};

const NAV = [
  { href: "/", label: "Jobs" },
  { href: "/freshers", label: "Freshers" },
  { href: "/remote", label: "Remote" },
  { href: "/funded", label: "Funded" },
  { href: "/about", label: "How it works" },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const channel = telegramChannelUrl();
  return (
    <html lang="en-IN" className={`${display.variable} ${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="aurora min-h-screen font-sans text-fg antialiased">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2">
          Skip to content
        </a>

        <header className="glass sticky top-0 z-40 border-b border-line">
          <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:px-6">
            <Logo />
            <nav className="hidden items-center gap-1 text-sm font-medium lg:flex" aria-label="Main">
              {NAV.map((n) => (
                <Link key={n.href} href={n.href} className="rounded-full px-3.5 py-2 text-muted transition hover:bg-surface-2 hover:text-fg">
                  {n.label}
                </Link>
              ))}
            </nav>
            <div className="ml-auto flex items-center gap-2">
              <ThemeToggle />
              <a
                href={telegramBotUrl()}
                target="_blank"
                rel="noopener"
                className="btn-primary inline-flex h-9 items-center gap-2 rounded-full px-4 text-sm font-semibold shadow-glow transition"
              >
                <TelegramIcon />
                <span className="hidden sm:inline">Get alerts</span>
                <span className="sm:hidden">Alerts</span>
              </a>
            </div>
          </div>
          <nav className="no-scrollbar mx-auto flex max-w-7xl gap-1 overflow-x-auto px-3 pb-2 text-sm font-medium lg:hidden" aria-label="Main mobile">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className="whitespace-nowrap rounded-full px-3 py-1.5 text-muted hover:text-fg">
                {n.label}
              </Link>
            ))}
          </nav>
        </header>

        <main id="main">{children}</main>

        <footer className="mt-28 border-t border-line">
          <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
            <div>
              <Logo />
              <p className="mt-4 max-w-sm text-sm leading-6 text-muted">
                {TAGLINE} A fully automatic job radar for India. Every job links to the employer&apos;s official apply page, and we never ask you for money.
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                <a href={telegramBotUrl()} target="_blank" rel="noopener" className="inline-flex items-center gap-2 rounded-full border border-line-strong px-4 py-2 text-sm font-semibold hover:border-primary">
                  <TelegramIcon /> Alerts bot
                </a>
                {channel && (
                  <a href={channel} target="_blank" rel="noopener" className="inline-flex items-center gap-2 rounded-full border border-line-strong px-4 py-2 text-sm font-semibold hover:border-primary">
                    <TelegramIcon /> Channel
                  </a>
                )}
              </div>
            </div>
            <FooterCol title="Explore">
              <FooterLink href="/">Latest jobs</FooterLink>
              <FooterLink href="/freshers">Fresher jobs</FooterLink>
              <FooterLink href="/remote">Remote jobs</FooterLink>
              <FooterLink href="/funded">Funded startups</FooterLink>
              <FooterLink href="/?yc=1">YC companies</FooterLink>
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
              <FooterLink href="/privacy">Privacy</FooterLink>
              <FooterLink href="/terms">Terms</FooterLink>
            </FooterCol>
          </div>
          <div className="border-t border-line">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-5 font-mono text-xs text-muted sm:px-6">
              <span>© {new Date().getFullYear()} Job95 · Made in India</span>
              <span className="inline-flex items-center gap-2">
                <span className="live-dot h-1.5 w-1.5 rounded-full bg-fresh" aria-hidden /> Radar refreshes every 4 hours
              </span>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}

function FooterCol({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-muted">{title}</p>
      <div className="mt-4 flex flex-col gap-2.5 text-sm">{children}</div>
    </div>
  );
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="text-fg-soft transition hover:text-primary-text">
      {children}
    </Link>
  );
}
