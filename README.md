# Job95

**New jobs, before the rush.**

Job95 automatically finds fresh job openings at tech, startup, product, MNC, Y Combinator, IT-services and
recently-funded companies hiring in India, straight from the employers' own hiring systems (ATS feeds),
several times a day. Every job links to the employer's own apply page.

Delivered through a **website** and a **Telegram bot + channel**. Fully automatic: no admin approval of companies or jobs.

> Status: Phase 1 (core pipeline), Phase 2 (Telegram) and Phase 3 (website) are built.
> Phase 4 (discovery & signals) and Phase 5 (hardening) follow.

---

## Repository layout

```
job95/
  apps/web/             Next.js site + /api/telegram webhook + /api/jobs + /api/health (Vercel)
  apps/worker/          crawl / notify / discover / seed scripts (GitHub Actions cron)
  packages/db/          Drizzle schema, migrations, Neon clients (postgres-js + neon-http)
  packages/core/        ATS adapters, normalizers, classifiers, scam filter, ATS detector, Telegram formatting
  packages/bot/         grammY bot (commands, setup flow), filter matching, rate-limited sender
  data/seed-companies.json   starting company list (every entry is verified live)
  data/gcc-companies.json    global companies with India tech centres (+ optional Workday tenant hints)
  data/sources.json          source registry: every data source, its terms and how we use it
  .github/workflows/    crawl-jobs (every 4h), discover (2x/day), ci
```

## Requirements

- Node 20+ and pnpm (the repo pins `pnpm@12.21.0` via `packageManager`)
- A [Neon](https://neon.tech) Postgres database (free tier)
- A Telegram bot from [@BotFather](https://t.me/BotFather) and a public channel with the bot as admin

## Local setup

```bash
pnpm install
cp .env.example .env              # fill in values (see below)
pnpm db:migrate                   # tables, indexes, search trigger
pnpm --filter worker seed         # load + verify data/seed-companies.json
pnpm --filter worker import-companies -- --max=50   # grow the list from YC / moreThanFAANGM / GCC / funded
pnpm --filter worker crawl        # pull jobs from every verified company
pnpm --filter worker notify -- --dry-run   # preview channel posts / alerts without sending
pnpm bot:dev                      # run the Telegram bot locally (long polling)
pnpm --filter web dev             # website on http://localhost:3000
```

### Environment variables

| Variable | Where | Purpose |
|---|---|---|
| `DATABASE_URL` | worker, web, GH Actions | Neon **pooled** connection string (host contains `-pooler`). |
| `DATABASE_URL_UNPOOLED` | local | Neon **direct** connection, used for migrations. |
| `TELEGRAM_BOT_TOKEN` | worker, web, GH Actions | From @BotFather. |
| `TELEGRAM_CHANNEL_ID` | worker, web, GH Actions | `@channelname` (or `-100…` id). The bot must be a channel admin with *Post Messages*. |
| `TELEGRAM_WEBHOOK_SECRET` | web | Random string; Telegram sends it in `X-Telegram-Bot-Api-Secret-Token`. |
| `ADMIN_TELEGRAM_ID` | worker, web, GH Actions | Your numeric Telegram id (`/stats`, failure alerts). |
| `TELEGRAM_BOT_USERNAME` | web (optional) | Defaults to `Job95AlertsBot`; used for "Join on Telegram" links. |
| `SITE_URL` | web, worker, GH Actions | e.g. `https://job95.in`. Used for links, canonical URLs, sitemap, crawler User-Agent. |
| `CRON_SECRET` | web | Protects `/api/cron/*` routes (if used). |
| `CONTACT_EMAIL` | web | Public contact address (footer, privacy, terms). Set before launch. |
| `FEATURE_FUNDED` / `FEATURE_YC` | web | Funded section is on by default (`0` hides it); `FEATURE_YC=1` shows the YC filter. |
| `ADMIN_TOKEN` | web | Password for `/admin` (analytics dashboard). Use a long random string in production. |
| `ANALYTICS_SALT` | web | Random string used to hash daily visitor IDs. |
| `GEMINI_API_KEY` / `ANTHROPIC_API_KEY` / `LLM_ENABLED` | optional | LLM enrichment, off by default. |
| `CRAWL_CONCURRENCY` | optional | Companies crawled in parallel (default 5). |
| `CHANNEL_MAX_POSTS` | optional | Channel posts per run (default 40); the rest go into one "+N more" post. |
| `USD_TO_INR` | optional | Conversion rate (default 88). |

`.env` is gitignored. Never commit it.

## Commands

| Command | What it does |
|---|---|
| `pnpm typecheck` / `pnpm lint` / `pnpm test` | TypeScript, ESLint, Vitest |
| `pnpm db:generate` / `pnpm db:migrate` | New migration after editing the schema / apply migrations |
| `pnpm --filter worker seed [-- --all]` | Verify seed companies (`--all` re-verifies verified ones too) |
| `pnpm --filter worker crawl [-- --company=<slug>]` | Crawl all (or one) companies |
| `pnpm --filter worker notify [-- --dry-run] [--channel-limit=N] [--skip-channel] [--skip-alerts]` | Channel posts + subscriber alerts |
| `pnpm --filter worker discover` | Discovery run |
| `pnpm --filter worker stats [-- --sample=<slug>\|all]` | DB summary |
| `pnpm bot:dev` | Bot with long polling (removes the webhook; run `telegram:set-webhook` again afterwards) |
| `pnpm telegram:set-webhook [-- --info]` | Register `SITE_URL/api/telegram` as the bot webhook (and the command menu) |

## How the pipeline works

1. **Sources (employer-owned only).** Public JSON APIs of Greenhouse, Lever, Ashby and SmartRecruiters, plus
   employers' own **Workday** career sites (lower trust: robots.txt checked, ~1 request/second, 20 per page,
   India only, 403/429 backs off). Job boards (Naukri, LinkedIn, Indeed, Glassdoor…) are never scraped.
   Every source, its terms and how we use it is listed in `data/sources.json`.
2. **Company discovery.** `import-companies` (part of `discover`) reads public company lists — the YC directory
   (yc-oss), [moreThanFAANGM](https://github.com/Kaustubh-Natuskar/moreThanFAANGM) (MIT, thanks!),
   `data/gcc-companies.json` and our funding feed — only for names and websites. A company is activated only when
   its own job feed is found **and** lists jobs in India; everything else stays inactive and is retried weekly
   (`IMPORT_MAX_PER_RUN` detections per run).
3. **ATS detection.** Hint → careers pages (robots.txt respected; follows up to 2 "open positions" links) →
   Workday tenants (read from the tenant's robots.txt; large employers only) → slug guesses, each confirmed by
   calling the real endpoint. Guessed slugs must match the company name and, for Indian companies, list India jobs.
   One Workday 429 pauses all Workday checks for 30 minutes.
4. **Crawl.** 5 companies at a time, 300–1500 ms jitter, per-host politeness, timeouts, retries with backoff.
5. **Normalize & tag.** India/remote filter, city normalization, experience band + fresher flag, role category/family,
   ~200 skills, INR salary, scam filter, content hash (includes `ENRICH_VERSION`: bump it to re-tag all jobs).
   Experience levels for filters, bot and channel: Fresher, 0–1, 1–2, 2–3, 3–4 and 5+ years, matched on the
   job's minimum required years (`packages/db/src/levels.ts`); fresher-to-4-years roles rank first in the channel.
6. **Store.** `first_seen_at` is set once and never overwritten. Near-duplicates are kept as `rejected/duplicate`.
7. **Expiry.** Missing from **2 consecutive successful** fetches → closed. Failed fetches never close anything.
   Closed jobs show a banner for 30 days, then return **410 Gone**. To stay inside Neon's free 0.5 GB, closed jobs
   are deleted after 60 days, analytics after 90, and rejected jobs drop their text (`apps/worker/src/lib/cleanup.ts`).
8. **Notify.** Best fresh tech/semi-tech jobs to the channel (cap 40, max 2 per company, "+N more" summary);
   personal alerts (instant outside 22:00–08:00 IST, or a 09:00 IST daily digest), ≤25 msg/s, 1 msg/s per chat,
   honours `retry_after`; users who block the bot are paused.

## Cron (GitHub Actions)

- **`crawl-jobs.yml`**, every 4 hours (`0 */4 * * *` UTC): `crawl` then `notify`. `concurrency` prevents overlaps.
- **`discover.yml`**, twice a day (`30 2,14 * * *` UTC = 08:00 and 20:00 IST).
- **`ci.yml`**: typecheck, lint, tests and web build on every push.

All support **Run workflow** (manual `workflow_dispatch`). Required repo secrets
(*Settings → Secrets and variables → Actions*): `DATABASE_URL`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHANNEL_ID`,
`ADMIN_TELEGRAM_ID`, and `SITE_URL` once the site is live. Without `DATABASE_URL` the jobs skip instead of failing.

**Going faster later:** change the cron in `crawl-jobs.yml` (e.g. `0 * * * *` for hourly). A typical full crawl
takes 2–4 minutes, so hourly fits easily in the free GitHub Actions minutes for a public repo.

## Deploying the website (Vercel, free Hobby plan)

1. On [vercel.com](https://vercel.com): **Add New → Project →** import the `job95` GitHub repo.
2. **Root Directory:** `apps/web` (Framework preset: Next.js). Leave install/build commands at their defaults.
3. **Environment variables** (Production): `DATABASE_URL`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`,
   `TELEGRAM_CHANNEL_ID`, `ADMIN_TELEGRAM_ID`, `SITE_URL` (your Vercel URL or custom domain), and
   `ENABLE_EXPERIMENTAL_COREPACK=1` (so Vercel uses the pinned pnpm version).
4. **Deploy.** Check `https://<your-site>/api/health`, which should return `"ok": true`.
5. Put the same `SITE_URL` in your local `.env` and in the GitHub secret, then register the bot webhook:
   ```bash
   pnpm telegram:set-webhook
   ```
   From now on the bot runs on Vercel. Don't run `pnpm bot:dev` against the production bot (it removes the webhook).
6. Optional: add a custom domain (e.g. `job95.in`) in Vercel → Domains, update `SITE_URL` everywhere, and re-run step 5.
7. Submit `https://<your-site>/sitemap.xml` in Google Search Console.

Note: Vercel's Hobby plan is for non-commercial use. If Job95 starts earning money, move to Pro.

## Website

- `/`: hero, live counters, filters (search, role, role type, experience, city, company type, posted within, remote, YC, funded).
  All filters are URL params, so every view is shareable. Cursor pagination.
- `/jobs/[slug]`: job detail with schema.org `JobPosting` JSON-LD (only on job pages), similar jobs, closed banner, 410 after 30 days.
- `/companies/[slug]`, `/funded`, `/freshers`, `/remote`, `/city/[city]`, `/about`, `/privacy`, `/terms`.
- `/sitemap.xml` (index, chunked by 5,000 jobs), `/robots.txt`, Open Graph images.
- `GET /api/jobs` (public JSON, light rate limit), `GET /api/health`, `POST /api/telegram` (webhook).

## Admin & analytics

- `/admin` (sign in with `ADMIN_TOKEN`): visitors, page views, apply clicks, apply rate, searches, saves, shares,
  top pages, referrers, devices, countries, most-applied jobs, product health (jobs, companies, subscribers,
  alerts), recent crawler runs and detected funding rounds. Periods: 7 / 30 / 90 days.
- Tracking is first-party and privacy-friendly: no cookies on visitors, no third-party scripts, IPs never stored.
  A visitor is `sha256(daily salt + IP + user agent)`, so it can't be linked across days. Bots and browsers
  sending Do-Not-Track / Global Privacy Control are not counted. Events go to `analytics_events`.
- Admin session: httpOnly, SameSite=Strict cookie (HMAC of the token); 5 login attempts per 10 minutes per IP.

## Funding news

`pnpm --filter worker funding` (also part of `discover`, twice a day) reads Google News, Inc42 and YourStory,
keeps Indian stories, extracts company / round / amount / investors, merges duplicates (same company ±10 days),
auto-accepts with 2+ sources or a confident extraction, marks matching companies "recently funded" for 90 days,
and adds new companies (looking for their job boards automatically).

## Security

- HTTP security headers on every response (`apps/web/next.config.ts`): Content-Security-Policy (own scripts/styles only,
  images from self + Google's favicon service), HSTS with preload, `X-Frame-Options: DENY`, `nosniff`, strict
  Referrer-Policy, Permissions-Policy (no camera/mic/location), COOP. No `X-Powered-By`.
- Telegram webhook: secret header compared in constant time, POST only, body size limit, no internals in errors.
- Every outbound link (apply URLs from employer ATS feeds) must be http(s); anything else falls back to the job page.
  Jobs that fail the scam filter or have invalid URLs are never shown.
- All SQL goes through Drizzle / tagged templates (parameterised); search uses `websearch_to_tsquery` with a 100-char cap.
- `/api/jobs` is rate-limited per IP (best effort per instance); `/api/health` exposes only up/down and crawl age.
- Secrets live only in `.env` (gitignored), Vercel env vars and GitHub Actions secrets. Git history was scanned: no secrets.
- `pnpm audit`: 0 known vulnerabilities (an old esbuild inside drizzle-kit is overridden in `pnpm-workspace.yaml`).
- Recommended on Vercel: enable the Firewall's bot protection / attack challenge mode if you see abuse, and
  rotate `TELEGRAM_BOT_TOKEN` via @BotFather if it is ever exposed.

## Cost

Everything runs on free tiers: Neon free, Vercel Hobby, GitHub Actions. Nothing paid is required.
