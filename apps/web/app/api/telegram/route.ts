import { createBot, type AnyDb } from "@job95/bot";
import { getHttpDb } from "@job95/db/http";
import { webhookCallback } from "grammy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

let handler: ((req: Request) => Promise<Response>) | undefined;

/** Telegram webhook. Registered via `pnpm telegram:set-webhook`; verified with X-Telegram-Bot-Api-Secret-Token. */
export async function POST(req: Request) {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!secret || !token) return new Response("not configured", { status: 503 });
  if (req.headers.get("x-telegram-bot-api-secret-token") !== secret) return new Response("unauthorized", { status: 401 });

  handler ??= webhookCallback(createBot({ token, db: getHttpDb() as unknown as AnyDb, adminId: process.env.ADMIN_TELEGRAM_ID }), "std/http", {
    secretToken: secret,
    onTimeout: "return",
    timeoutMilliseconds: 9_000,
  });
  return handler(req);
}
