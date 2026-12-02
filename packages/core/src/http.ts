/**
 * Polite HTTP client: timeouts, retries with exponential backoff + jitter,
 * Retry-After support, and a per-host minimum gap between requests.
 */
import type { z } from "zod";

export const DEFAULT_SITE_URL = "https://job95.in";

export function userAgent(): string {
  const site = (process.env.SITE_URL || DEFAULT_SITE_URL).replace(/\/$/, "");
  return `Job95Bot/1.0 (+${site}/bot)`;
}

export class HttpError extends Error {
  constructor(
    public status: number,
    public url: string,
    message?: string,
  ) {
    super(message ?? `HTTP ${status} for ${url}`);
    this.name = "HttpError";
  }
}

export type FetchOptions = {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
  timeoutMs?: number;
  retries?: number;
  /** Minimum ms between two requests to the same host. */
  hostGapMs?: number;
};

export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
export const jitter = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));

/* ------------------------------------------------ per-host politeness gate */

const hostNext = new Map<string, number>();

async function waitForHost(host: string, gapMs: number): Promise<void> {
  if (gapMs <= 0) return;
  const now = Date.now();
  const next = hostNext.get(host) ?? 0;
  const at = Math.max(now, next);
  hostNext.set(host, at + gapMs);
  if (at > now) await sleep(at - now);
}

/** Override the gap for a specific host (e.g. Workday tenants: 1 req/sec). */
const hostGapOverrides: Array<[RegExp, number]> = [[/\.myworkdayjobs\.com$/i, 1000]];

function gapFor(host: string, fallback: number): number {
  for (const [re, gap] of hostGapOverrides) if (re.test(host)) return gap;
  return fallback;
}

function isRetryable(status: number): boolean {
  return status === 408 || status === 425 || status === 429 || status >= 500;
}

function retryAfterMs(res: Response): number | null {
  const h = res.headers.get("retry-after");
  if (!h) return null;
  const secs = Number(h);
  if (Number.isFinite(secs)) return Math.min(secs * 1000, 60_000);
  const date = Date.parse(h);
  return Number.isFinite(date) ? Math.min(Math.max(0, date - Date.now()), 60_000) : null;
}

/** fetch() with timeout + retry. Returns the Response for any non-retryable status. */
export async function politeFetch(url: string, opts: FetchOptions = {}): Promise<Response> {
  const { timeoutMs = 15_000, retries = 3, hostGapMs = 250 } = opts;
  const host = new URL(url).host;
  let lastErr: unknown;

  for (let attempt = 0; attempt <= retries; attempt++) {
    await waitForHost(host, gapFor(host, hostGapMs));
    try {
      const res = await fetch(url, {
        method: opts.method ?? "GET",
        body: opts.body,
        redirect: "follow",
        signal: AbortSignal.timeout(timeoutMs),
        headers: {
          "User-Agent": userAgent(),
          Accept: "application/json, text/html;q=0.9, */*;q=0.8",
          ...opts.headers,
        },
      });
      if (!isRetryable(res.status) || attempt === retries) return res;
      lastErr = new HttpError(res.status, url);
      const wait = retryAfterMs(res) ?? backoff(attempt);
      await res.body?.cancel().catch(() => {});
      await sleep(wait);
    } catch (err) {
      lastErr = err;
      if (attempt === retries) break;
      await sleep(backoff(attempt));
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}

function backoff(attempt: number): number {
  return Math.min(1000 * 2 ** attempt, 15_000) + jitter(0, 500);
}

/** Fetch JSON and validate it with a zod schema. Throws HttpError on non-2xx. */
export async function fetchJson<T extends z.ZodType>(url: string, schema: T, opts: FetchOptions = {}): Promise<z.infer<T>> {
  const res = await politeFetch(url, opts);
  if (!res.ok) {
    await res.body?.cancel().catch(() => {});
    throw new HttpError(res.status, url);
  }
  const data: unknown = await res.json();
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    throw new Error(`Unexpected response shape from ${url}: ${parsed.error.issues.slice(0, 3).map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`);
  }
  return parsed.data;
}

/** Fetch an HTML page (text). Returns null on non-2xx. */
export async function fetchText(url: string, opts: FetchOptions = {}): Promise<{ url: string; status: number; text: string } | null> {
  const res = await politeFetch(url, { retries: 1, ...opts, headers: { Accept: "text/html,*/*;q=0.8", ...opts.headers } });
  if (!res.ok) {
    await res.body?.cancel().catch(() => {});
    return null;
  }
  const text = await res.text();
  return { url: res.url || url, status: res.status, text: text.slice(0, 2_000_000) };
}

/** Run async tasks with bounded concurrency. */
export async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T, i: number) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i] as T, i);
    }
  });
  await Promise.all(workers);
  return out;
}
