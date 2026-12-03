export const SITE_NAME = "Job95";
export const TAGLINE = "New jobs, before the rush.";

/**
 * Sections that stay hidden until their data pipeline is live (Phase 4), so visitors
 * never land on an empty page. Flip with env vars once there is data.
 */
export const FEATURES = {
  funded: process.env.FEATURE_FUNDED !== "0", // funding pipeline is live
  yc: process.env.FEATURE_YC === "1",
};

/** Contact address shown in privacy/terms/footer. Set CONTACT_EMAIL before launch. */
export function contactEmail(): string | null {
  const e = process.env.CONTACT_EMAIL?.trim();
  return e && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : null;
}

export function siteUrl(): string {
  const env = process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "");
  return (env || "http://localhost:3000").replace(/\/$/, "");
}

export function telegramBotUrl(start?: string): string {
  const bot = (process.env.TELEGRAM_BOT_USERNAME || "Job95AlertsBot").replace(/^@/, "").replace(/[^A-Za-z0-9_]/g, "");
  const s = start ? start.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64) : "";
  return `https://t.me/${bot}${s ? `?start=${s}` : ""}`;
}

export function telegramChannelUrl(): string | null {
  const ch = process.env.TELEGRAM_CHANNEL_ID;
  return ch && /^@[A-Za-z0-9_]{5,32}$/.test(ch) ? `https://t.me/${ch.slice(1)}` : null;
}

/**
 * Only allow http(s) links to leave the site. Apply URLs come from employers' ATS feeds;
 * anything else (javascript:, data:, garbage) is replaced by the job page itself.
 */
export function safeExternalUrl(url: string | null | undefined, fallback = "/"): string {
  if (!url) return fallback;
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : fallback;
  } catch {
    return fallback;
  }
}
