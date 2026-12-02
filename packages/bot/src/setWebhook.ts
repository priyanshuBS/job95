/**
 * Register the production webhook: SITE_URL/api/telegram with TELEGRAM_WEBHOOK_SECRET.
 *   pnpm telegram:set-webhook            # set
 *   pnpm telegram:set-webhook -- --info  # show current webhook
 */
import { loadEnv, requireEnv } from "@job95/db";
import { Api } from "grammy";
import { BOT_COMMANDS } from "./bot";

loadEnv();
const api = new Api(requireEnv("TELEGRAM_BOT_TOKEN"));
if (process.argv.includes("--info")) {
  console.log(await api.getWebhookInfo());
} else {
  const site = requireEnv("SITE_URL").replace(/\/$/, "");
  const url = `${site}/api/telegram`;
  await api.setWebhook(url, {
    secret_token: requireEnv("TELEGRAM_WEBHOOK_SECRET"),
    allowed_updates: ["message", "callback_query"],
    drop_pending_updates: false,
  });
  await api.setMyCommands(BOT_COMMANDS);
  console.log(`✅ Webhook set to ${url}`);
  console.log(await api.getWebhookInfo());
}
