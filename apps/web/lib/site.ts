export const SITE_NAME = "Job95";
export const TAGLINE = "New jobs, before the rush.";

export function siteUrl(): string {
  const env = process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "");
  return (env || "http://localhost:3000").replace(/\/$/, "");
}

export function telegramBotUrl(start?: string): string {
  const bot = (process.env.TELEGRAM_BOT_USERNAME || "Job95AlertsBot").replace(/^@/, "");
  return `https://t.me/${bot}${start ? `?start=${encodeURIComponent(start)}` : ""}`;
}

export function telegramChannelUrl(): string | null {
  const ch = process.env.TELEGRAM_CHANNEL_ID;
  return ch && ch.startsWith("@") ? `https://t.me/${ch.slice(1)}` : null;
}
