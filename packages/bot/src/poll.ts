/**
 * Local development: run the bot with long polling (no public URL needed).
 * Removes any webhook first; production uses the webhook route on Vercel (Phase 3).
 *   pnpm --filter @job95/bot dev
 */
import { createNodeDb } from "@job95/db/node";
import { requireEnv } from "@job95/db";
import { BOT_COMMANDS, createBot } from "./bot";

const { db } = createNodeDb();
const bot = createBot({ token: requireEnv("TELEGRAM_BOT_TOKEN"), db, adminId: process.env.ADMIN_TELEGRAM_ID });
await bot.api.deleteWebhook();
await bot.api.setMyCommands(BOT_COMMANDS);
const me = await bot.api.getMe();
console.log(`🤖 @${me.username} polling… (Ctrl+C to stop)`);
await bot.start({ drop_pending_updates: true });
