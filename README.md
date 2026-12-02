# Job95

**New jobs, before the rush.**

Job95 automatically finds fresh job openings at tech, startup, product, MNC, Y Combinator, IT-services and
recently-funded companies hiring in India, straight from the employers' own hiring systems (ATS feeds),
several times a day. Every job links to the employer's own apply page.

Delivered through a website and a Telegram bot + channel. Fully automatic — no admin approval of companies or jobs.

> Status: **Phase 1 (core pipeline)** complete. Telegram (Phase 2), website (Phase 3), discovery & signals
> (Phase 4) and hardening (Phase 5) follow.

---

## Repository layout

```
job95/
  apps/worker/          crawl / discover / seed scripts (run by GitHub Actions cron)
  packages/db/          Drizzle schema, migrations, Neon clients (postgres-js + neon-http)
  packages/core/        ATS adapters, normalizers, classifiers, scam filter, ATS detector
  data/seed-companies.json   starting company list (every entry is verified live)
```

## Requirements

- Node 20+ and pnpm 9+
- A [Neon](https://neon.tech) Postgres database (free tier is enough)

## Setup

```bash
pnpm install
cp .env.example .env        # fill in DATABASE_URL and DATABASE_URL_UNPOOLED
pnpm db:migrate             # creates tables, indexes and the search trigger on Neon
pnpm --filter worker seed   # loads data/seed-companies.json and verifies each company's ATS live
pnpm --filter worker crawl  # pulls jobs from every verified company
pnpm --filter worker stats  # quick summary of what's in the DB
```

### Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | yes | Neon **pooled** connection string (host contains `-pooler`). Used by the app and worker. |
| `DATABASE_URL_UNPOOLED` | yes | Neon **direct** connection string. Used for migrations. |
| `TELEGRAM_BOT_TOKEN` | Phase 2 | From @BotFather. |
| `TELEGRAM_CHANNEL_ID` | Phase 2 | `@channelname` or `-100…` id. The bot must be a channel admin. |
| `TELEGRAM_WEBHOOK_SECRET` | Phase 2 | Random string; verifies Telegram webhook calls. |
| `ADMIN_TELEGRAM_ID` | Phase 2 | Your numeric Telegram id (for `/stats` and failure alerts). |
| `SITE_URL` | Phase 3 | e.g. `https://job95.in`. Also used in the crawler User-Agent. |
| `CRON_SECRET` | Phase 3 | Protects `/api/cron/*` routes. |
| `GEMINI_API_KEY` / `ANTHROPIC_API_KEY` | optional | LLM enrichment; only used when `LLM_ENABLED=true`. |
| `CRAWL_CONCURRENCY` | optional | Companies crawled in parallel (default 5). |
| `USD_TO_INR` | optional | Conversion rate for USD salaries (default 88). |

`.env` is gitignored. Never commit it.

## Commands

| Command | What it does |
|---|---|
| `pnpm typecheck` | TypeScript across all packages |
| `pnpm lint` | ESLint |
| `pnpm test` | Vitest unit tests (normalizers, classifiers, scam filter, detector helpers) |
| `pnpm db:generate` | Generate a new migration after editing `packages/db/src/schema.ts` |
| `pnpm db:migrate` | Apply migrations (uses `DATABASE_URL_UNPOOLED`) |
| `pnpm --filter worker seed [-- --all]` | Verify seed companies (`--all` re-verifies already-verified ones) |
| `pnpm --filter worker crawl [-- --company=<slug>]` | Crawl all (or one) companies |
| `pnpm --filter worker discover` | Discovery run (Phase 1: retries unverified seed companies) |
| `pnpm --filter worker stats [-- --sample=<company-slug>\|all]` | DB summary |

## How the pipeline works

1. **Sources (employer-owned only).** Public JSON APIs of Greenhouse, Lever and Ashby. Workday and
   SmartRecruiters detection is built in; their crawl adapters come in Phase 4. Job boards (Naukri,
   LinkedIn, Indeed, Glassdoor…) are never scraped.
2. **ATS detection.** For each company: try the seed hint → scan careers pages (robots.txt respected) for
   known ATS hosts, including iframes → try slug guesses against the JSON APIs. Every candidate is
   confirmed by calling the real endpoint. Companies we can't verify stay `active=false` and are retried
   by `discover`.
3. **Crawl.** 5 companies at a time with 300–1500 ms random jitter, per-host politeness, 15–30 s timeouts,
   3 retries with exponential backoff (honours `Retry-After`). User-Agent `Job95Bot/1.0 (+SITE_URL/bot)`.
4. **Normalize & tag** (`packages/core`): India/remote location filter + city normalization, experience
   band & fresher flag, role category/family, ~200 skills, salary → annual INR, scam/quality filter,
   content hash.
5. **Store.** Unique on `(company_id, ats, external_id)`. `first_seen_at` is set once and never
   overwritten — it powers "Posted Xh ago". Near-duplicates (same company + normalized title + city
   within 7 days) are kept as `rejected/duplicate` and promoted if the original closes.
6. **Expiry.** A job missing from its company's feed in **2 consecutive successful fetches** is closed.
   A failed fetch never closes anything. A board that fails 10 times in a row is deactivated and retried weekly.
7. **Search.** `jobs.search_vector` (tsvector) is maintained by a trigger: title & company (A), skills (B),
   description (C), with a GIN index.

Every crawl writes a `crawl_runs` row with stats (companies checked, new, updated, closed, rejected, errors).

## Cron (GitHub Actions)

Added in Phase 2:

- `crawl-jobs.yml` — every 4 hours (`0 */4 * * *` UTC): `crawl` then `notify`, never overlapping.
- `discover.yml` — twice a day (`30 2,14 * * *` UTC).

Both support manual runs via `workflow_dispatch`. Secrets come from GitHub Actions secrets.

## Cost

Everything runs on free tiers: Neon free, Vercel Hobby, GitHub Actions.
