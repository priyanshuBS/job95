/**
 * Rate-limited Telegram sender for bulk sends (notify worker).
 *  - global: ≤ 25 messages / second
 *  - per chat: ≥ 1.1 s between messages (channels: ≥ 3.1 s, ~20/min)
 *  - HTTP 429 → wait retry_after and retry; 403 (blocked / kicked) → reported to caller
 */
import { Api, GrammyError } from "grammy";

type SendOptions = Parameters<Api["sendMessage"]>[2];

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export type SendResult = { ok: true; messageId: number } | { ok: false; blocked: boolean; error: string };

export class TelegramSender {
  readonly api: Api;
  private globalTimes: number[] = [];
  private chatNext = new Map<string, number>();
  sent = 0;
  failed = 0;

  constructor(
    token: string,
    private opts: { globalPerSecond?: number; chatGapMs?: number; channelGapMs?: number } = {},
  ) {
    this.api = new Api(token);
  }

  private async throttle(chatId: string | number) {
    const perSec = this.opts.globalPerSecond ?? 25;
    // global sliding window
    for (;;) {
      const now = Date.now();
      this.globalTimes = this.globalTimes.filter((t) => now - t < 1000);
      if (this.globalTimes.length < perSec) break;
      await sleep(1000 - (now - (this.globalTimes[0] ?? now)) + 5);
    }
    // per chat
    const key = String(chatId);
    const isChannel = key.startsWith("@") || key.startsWith("-100");
    const gap = isChannel ? (this.opts.channelGapMs ?? 3100) : (this.opts.chatGapMs ?? 1100);
    const now = Date.now();
    const at = Math.max(now, this.chatNext.get(key) ?? 0);
    this.chatNext.set(key, at + gap);
    if (at > now) await sleep(at - now);
    this.globalTimes.push(Date.now());
  }

  async sendMessage(chatId: string | number, text: string, other?: SendOptions): Promise<SendResult> {
    for (let attempt = 0; attempt < 4; attempt++) {
      await this.throttle(chatId);
      try {
        const m = await this.api.sendMessage(chatId, text, other);
        this.sent++;
        return { ok: true, messageId: m.message_id };
      } catch (err) {
        if (err instanceof GrammyError) {
          if (err.error_code === 429) {
            const wait = (err.parameters.retry_after ?? 5) * 1000 + 250;
            await sleep(Math.min(wait, 120_000));
            continue;
          }
          if (err.error_code === 403 || /chat not found|user is deactivated/i.test(err.description)) {
            this.failed++;
            return { ok: false, blocked: true, error: err.description };
          }
          this.failed++;
          return { ok: false, blocked: false, error: err.description };
        }
        // network error → short backoff and retry
        if (attempt < 3) {
          await sleep(1000 * 2 ** attempt);
          continue;
        }
        this.failed++;
        return { ok: false, blocked: false, error: String(err) };
      }
    }
    this.failed++;
    return { ok: false, blocked: false, error: "rate limited too many times" };
  }
}
