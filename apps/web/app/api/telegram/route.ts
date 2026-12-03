import { timingSafeEqual } from "node:crypto";
import { createBot, type AnyDb } from "@job95/bot";
import { getHttpDb } from "@job95/db/http";
import { webhookCallback } from "grammy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Telegram updates are small; anything larger is not from Telegram. */
const MAX_BODY_BYTES = 256 * 1024;

let handler: ((req: Request) => Promise<Response>) | undefined;

function sameSecret(a: string | null, b: string): boolean {
  if (!a) return false;
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Telegram webhook. Registered via `pnpm telegram:set-webhook`; verified with X-Telegram-Bot-Api-Secret-Token. */
export async function POST(req: Request) {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!secret || !token) return new Response("not configured", { status: 503 });
  if (!sameSecret(req.headers.get("x-telegram-bot-api-secret-token"), secret)) return new Response("unauthorized", { status: 401 });
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > MAX_BODY_BYTES) return new Response("payload too large", { status: 413 });

  handler ??= webhookCallback(createBot({ token, db: getHttpDb() as unknown as AnyDb, adminId: process.env.ADMIN_TELEGRAM_ID }), "std/http", {
    secretToken: secret,
    onTimeout: "return",
    timeoutMilliseconds: 9_000,
  });
  try {
    return await handler(req);
  } catch {
    // Never leak internals to the caller; Telegram will retry on non-2xx.
    return new Response("error", { status: 500 });
  }
}

export function GET() {
  return new Response("method not allowed", { status: 405, headers: { Allow: "POST" } });
}
