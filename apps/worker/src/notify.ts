/**
 * Notify (runs right after each crawl):
 *  1. Channel: post the best new tech / semi-tech jobs (cap per run), then one "+N more" summary.
 *  2. Subscribers: personalised alerts — instant (outside 22:00–08:00 IST) or a daily digest at 9:00 IST.
 *
 *   pnpm --filter worker notify [-- --dry-run] [--channel-limit=N] [--skip-channel] [--skip-alerts]
 */
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { TelegramSender, andAll, filterConditions, jobCardColumns, jobKeyboard, toCard } from "@job95/bot";
import { InlineKeyboard } from "grammy";
import { channelScore, escapeHtml, formatJobLine, formatJobPost, siteUrl, type JobCard } from "@job95/core";
import { createNodeDb, type NodeDb } from "@job95/db/node";
import { alertsSent, companies, jobFeedback, jobs, subscribers, type Subscriber } from "@job95/db/schema";
import { and, desc, eq, gt, inArray, isNotNull, isNull, notExists, or, sql } from "drizzle-orm";
import { Run } from "./lib/runs";

const CHANNEL_MAX_POSTS = Number(process.env.CHANNEL_MAX_POSTS) || 40;
const CHANNEL_WINDOW_HOURS = Number(process.env.CHANNEL_WINDOW_HOURS) || 12;
/** Don't announce jobs the employer posted long ago (e.g. a newly added company's backlog). */
const MAX_POSTED_AGE_DAYS = Number(process.env.MAX_POSTED_AGE_DAYS) || 3;
const ALERT_MAX_JOBS = 10;
const INDIVIDUAL_MAX = 3;

type Opts = { dryRun: boolean; channelLimit: number; skipChannel: boolean; skipAlerts: boolean; ignoreQuietHours?: boolean; now: Date };

/* ------------------------------------------------------------- IST time */

const IST_OFFSET_MS = 330 * 60_000;
export function istHour(d: Date): number {
  return new Date(d.getTime() + IST_OFFSET_MS).getUTCHours();
}
/** Most recent 09:00 IST at or before `d` (as a UTC Date). */
export function lastIst9am(d: Date): Date {
  const ist = new Date(d.getTime() + IST_OFFSET_MS);
  const nine = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate(), 9, 0, 0) - IST_OFFSET_MS;
  return new Date(nine <= d.getTime() ? nine : nine - 86_400_000);
}
export const inQuietHours = (d: Date) => {
  const h = istHour(d);
  return h >= 22 || h < 8;
};

const freshEnough = (now: Date) =>
  or(isNull(jobs.postedAt), gt(jobs.postedAt, new Date(now.getTime() - MAX_POSTED_AGE_DAYS * 86_400_000)));

/* --------------------------------------------------------------- channel */

async function postToChannel(db: NodeDb, sender: TelegramSender | null, channelId: string, run: Run, o: Opts) {
  const since = new Date(o.now.getTime() - CHANNEL_WINDOW_HOURS * 3_600_000);
  const rows = await db
    .select(jobCardColumns)
    .from(jobs)
    .innerJoin(companies, eq(companies.id, jobs.companyId))
    .where(
      and(
        eq(jobs.status, "open"),
        inArray(jobs.roleCategory, ["tech", "semi_tech"]),
        isNull(jobs.postedToChannelAt),
        gt(jobs.firstSeenAt, since),
        freshEnough(o.now),
      ),
    );
  const cards = rows.map(toCard).sort((a, b) => channelScore(b, o.now) - channelScore(a, o.now));
  // Max 2 posts per company per run so one big employer can't flood the channel.
  const perCompany = new Map<string, number>();
  const top: JobCard[] = [];
  const rest: JobCard[] = [];
  for (const c of cards) {
    const n = perCompany.get(c.companyName) ?? 0;
    if (top.length < o.channelLimit && n < 2) {
      top.push(c);
      perCompany.set(c.companyName, n + 1);
    } else rest.push(c);
  }
  run.stats.channel_candidates = cards.length;
  console.log(`Channel ${channelId}: ${cards.length} candidates → ${top.length} posts + ${rest.length} in summary`);

  if (o.dryRun || !sender) {
    top.forEach((c) => console.log(`\n--- would post (score ${channelScore(c, o.now).toFixed(0)}) ---\n${formatJobPost(c, o.now)}`));
    return;
  }

  for (const c of top) {
    const res = await sender.sendMessage(channelId, formatJobPost(c, o.now), {
      parse_mode: "HTML",
      link_preview_options: { is_disabled: true },
      reply_markup: jobKeyboard(c, { feedback: false }),
    });
    if (res.ok) {
      await db.update(jobs).set({ postedToChannelAt: new Date() }).where(eq(jobs.id, c.id));
      run.inc("channel_posts");
    } else {
      run.error(`channel:${c.id}`, res.error);
      if (res.blocked) throw new Error(`Bot cannot post to ${channelId}: ${res.error}. Is it an admin with "Post Messages"?`);
    }
  }

  if (rest.length) {
    const site = siteUrl();
    const text = `➕ <b>${rest.length} more new job${rest.length > 1 ? "s" : ""}</b> just added${site ? ` on ${escapeHtml(site.replace(/^https?:\/\//, ""))}` : ""}.`;
    const kb = site ? new InlineKeyboard().url("See all new jobs", `${site}/?posted=6h`) : undefined;
    const res = await sender.sendMessage(channelId, text, { parse_mode: "HTML", reply_markup: kb });
    if (res.ok) {
      run.inc("channel_summary");
      for (let i = 0; i < rest.length; i += 500) {
        await db.update(jobs).set({ postedToChannelAt: new Date() }).where(inArray(jobs.id, rest.slice(i, i + 500).map((r) => r.id)));
      }
    }
  }
}

/* ---------------------------------------------------------------- alerts */

function dueFor(sub: Subscriber, now: Date, ignoreQuietHours = false): boolean {
  if (sub.frequency === "daily") {
    const h = istHour(now);
    if (h < 9 || h >= 22) return false;
    return !sub.lastAlertAt || sub.lastAlertAt < lastIst9am(now);
  }
  return ignoreQuietHours || !inQuietHours(now);
}

async function alertSubscriber(db: NodeDb, sender: TelegramSender | null, sub: Subscriber, run: Run, o: Opts) {
  const since = sub.lastAlertAt ?? sub.createdAt;
  const rows = await db
    .select(jobCardColumns)
    .from(jobs)
    .innerJoin(companies, eq(companies.id, jobs.companyId))
    .where(
      andAll([
        ...filterConditions(sub.filters),
        gt(jobs.firstSeenAt, since),
        freshEnough(o.now),
        notExists(db.select({ x: sql`1` }).from(alertsSent).where(and(eq(alertsSent.subscriberId, sub.id), eq(alertsSent.jobId, jobs.id)))),
        notExists(
          db
            .select({ x: sql`1` })
            .from(jobFeedback)
            .where(and(eq(jobFeedback.subscriberId, sub.id), eq(jobFeedback.jobId, jobs.id), eq(jobFeedback.action, "not_relevant"))),
        ),
      ]),
    )
    .orderBy(desc(jobs.isFresherFriendly), desc(jobs.firstSeenAt))
    .limit(ALERT_MAX_JOBS + 1);
  const cards = rows.map(toCard);
  const more = cards.length > ALERT_MAX_JOBS;
  const batch = cards.slice(0, ALERT_MAX_JOBS);

  if (o.dryRun || !sender) {
    console.log(`  subscriber ${sub.telegramUserId}: ${batch.length} job(s)${more ? "+" : ""} since ${since.toISOString()}`);
    return;
  }

  const delivered: number[] = [];
  let blocked = false;
  if (batch.length && batch.length <= INDIVIDUAL_MAX) {
    for (const c of batch) {
      const r = await sender.sendMessage(sub.telegramUserId, formatJobPost(c, o.now), {
        parse_mode: "HTML",
        link_preview_options: { is_disabled: true },
        reply_markup: jobKeyboard(c, { feedback: true }),
      });
      if (r.ok) delivered.push(c.id);
      else if (r.blocked) {
        blocked = true;
        break;
      }
    }
  } else if (batch.length) {
    const head = sub.frequency === "daily" ? "☀️ <b>Your daily Job95 digest</b>" : `🔔 <b>${batch.length}${more ? "+" : ""} new jobs for you</b>`;
    const kb = new InlineKeyboard().text("See more in the bot", "mo:0");
    if (siteUrl()) kb.url("🌐 Job95", `${siteUrl()}/`);
    const r = await sender.sendMessage(sub.telegramUserId, `${head}\n\n${batch.map((c) => formatJobLine(c, o.now)).join("\n\n")}`, {
      parse_mode: "HTML",
      link_preview_options: { is_disabled: true },
      reply_markup: kb,
    });
    if (r.ok) delivered.push(...batch.map((c) => c.id));
    else if (r.blocked) blocked = true;
  }

  if (delivered.length) {
    await db
      .insert(alertsSent)
      .values(delivered.map((jobId) => ({ subscriberId: sub.id, jobId })))
      .onConflictDoNothing();
    run.inc("alerts_sent", delivered.length);
    run.inc("subscribers_notified");
  }
  if (blocked) {
    await db.update(subscribers).set({ paused: true }).where(eq(subscribers.id, sub.id));
    run.inc("subscribers_blocked");
    return;
  }
  await db.update(subscribers).set({ lastAlertAt: o.now }).where(eq(subscribers.id, sub.id));
}

/* ------------------------------------------------------------------ main */

export async function runNotify(o: Opts) {
  const { db, close } = createNodeDb();
  const run = await Run.start(db, "notify");
  try {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    if (!token && !o.dryRun) throw new Error("TELEGRAM_BOT_TOKEN is not set");
    const sender = token && !o.dryRun ? new TelegramSender(token) : null;

    const channelId = process.env.TELEGRAM_CHANNEL_ID;
    if (!o.skipChannel && channelId) {
      try {
        await postToChannel(db, sender, channelId, run, o);
      } catch (err) {
        run.error("channel", err);
        console.error("channel:", (err as Error).message);
      }
    }

    if (!o.skipAlerts) {
      const subs = await db
        .select()
        .from(subscribers)
        .where(and(eq(subscribers.paused, false), isNull(subscribers.setupStep), isNotNull(subscribers.consentAt)));
      const due = subs.filter((s) => dueFor(s, o.now, o.ignoreQuietHours));
      run.stats.subscribers_total = subs.length;
      run.stats.subscribers_due = due.length;
      console.log(`Alerts: ${due.length}/${subs.length} subscribers due (IST hour ${istHour(o.now)}${inQuietHours(o.now) ? ", quiet hours" : ""})`);
      for (const s of due) {
        try {
          await alertSubscriber(db, sender, s, run, o);
        } catch (err) {
          run.error(`alert:${s.id}`, err);
        }
      }
    }
  } finally {
    await run.finish();
    console.log("\nNotify stats:", run.stats, run.errors.length ? run.errors.slice(0, 5) : "");
    await close();
  }
  return run;
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const arg = (n: string) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split("=")[1];
  await runNotify({
    dryRun: process.argv.includes("--dry-run"),
    channelLimit: arg("channel-limit") !== undefined ? Number(arg("channel-limit")) : CHANNEL_MAX_POSTS,
    skipChannel: process.argv.includes("--skip-channel"),
    skipAlerts: process.argv.includes("--skip-alerts"),
    ignoreQuietHours: process.argv.includes("--ignore-quiet-hours"), // manual testing only
    now: new Date(),
  });
}
