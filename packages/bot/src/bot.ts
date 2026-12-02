/**
 * Job95 Telegram bot (grammY). Works with any Drizzle Postgres client:
 * postgres-js in the worker / local polling, neon-http in the Vercel webhook.
 */
import { formatJobLine, jobPageUrl, parseDeepLink, siteUrl, withUtm } from "@job95/core";
import * as schema from "@job95/db/schema";
import { crawlRuns, jobFeedback, jobs, subscribers, companies, type SubscriberFilters, type Subscriber } from "@job95/db/schema";
import { and, desc, eq, notExists, sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { Bot, InlineKeyboard, type BotConfig, type Context } from "grammy";

type BotInfo = NonNullable<BotConfig<Context>["botInfo"]>;
import {
  CATEGORY_OPTIONS,
  CITY_OPTIONS,
  COMPANY_TYPE_OPTIONS,
  EXPERIENCE_OPTIONS,
  EXTRA_OPTIONS,
  FAMILY_OPTIONS,
  NCR,
  andAll,
  filterConditions,
  filtersSummary,
  jobCardColumns,
  toCard,
  type Option,
} from "./filters";

export type AnyDb = PgDatabase<PgQueryResultHKT, typeof schema>;

export const CONSENT_LINE = "🔒 We store your Telegram ID and filters to send you job alerts. /deleteme anytime.";

export const BOT_COMMANDS = [
  { command: "jobs", description: "Latest jobs matching your filters" },
  { command: "filters", description: "View or edit your filters" },
  { command: "saved", description: "Jobs you saved" },
  { command: "pause", description: "Pause alerts" },
  { command: "resume", description: "Resume alerts" },
  { command: "stop", description: "Stop alerts" },
  { command: "deleteme", description: "Delete all your data" },
  { command: "help", description: "How Job95 works" },
];

/* ------------------------------------------------------------ setup flow */

type StepKey = "cat" | "fam" | "exp" | "city" | "ctype" | "extra" | "freq";
const STEPS: StepKey[] = ["cat", "fam", "exp", "city", "ctype", "extra", "freq"];

const STEP_TITLE: Record<StepKey, string> = {
  cat: "1/7 · Which kind of roles?",
  fam: "2/7 · Which role types? (leave empty for any)",
  exp: "3/7 · Your experience level?",
  city: "4/7 · Where? (pick cities and/or Remote)",
  ctype: "5/7 · Company types? (leave empty for any)",
  extra: "6/7 · Only special companies?",
  freq: "7/7 · How often should we alert you?",
};

const STEP_OPTIONS: Record<Exclude<StepKey, "freq">, Option[]> = {
  cat: CATEGORY_OPTIONS,
  fam: FAMILY_OPTIONS,
  exp: EXPERIENCE_OPTIONS,
  city: CITY_OPTIONS,
  ctype: COMPANY_TYPE_OPTIONS,
  extra: EXTRA_OPTIONS,
};

function isSelected(step: StepKey, value: string, f: SubscriberFilters): boolean {
  switch (step) {
    case "cat":
      return (f.role_categories ?? []).includes(value as never);
    case "fam":
      return (f.role_families ?? []).includes(value);
    case "exp":
      return (f.experience_bands ?? []).includes(value as never);
    case "city":
      if (value === "remote") return Boolean(f.remote_ok);
      if (value === "ncr") return NCR.some((c) => (f.cities ?? []).includes(c));
      return (f.cities ?? []).includes(value);
    case "ctype":
      return (f.company_types ?? []).includes(value as never);
    case "extra":
      return Boolean(f[value as "only_hot" | "only_yc"]);
    default:
      return false;
  }
}

function toggle<T extends string>(arr: T[] | undefined, v: T): T[] {
  const s = new Set(arr ?? []);
  if (s.has(v)) s.delete(v);
  else s.add(v);
  return [...s];
}

export function applyToggle(step: StepKey, value: string, f: SubscriberFilters): SubscriberFilters {
  const n: SubscriberFilters = { ...f };
  switch (step) {
    case "cat":
      n.role_categories = toggle(n.role_categories, value as never);
      break;
    case "fam":
      n.role_families = toggle(n.role_families, value);
      break;
    case "exp":
      n.experience_bands = toggle(n.experience_bands, value as never);
      break;
    case "city":
      if (value === "remote") n.remote_ok = !n.remote_ok;
      else if (value === "ncr") {
        const has = NCR.some((c) => (n.cities ?? []).includes(c));
        n.cities = has ? (n.cities ?? []).filter((c) => !NCR.includes(c)) : [...new Set([...(n.cities ?? []), ...NCR])];
      } else n.cities = toggle(n.cities, value);
      break;
    case "ctype":
      n.company_types = toggle(n.company_types, value as never);
      break;
    case "extra":
      if (value === "only_hot") n.only_hot = !n.only_hot;
      if (value === "only_yc") n.only_yc = !n.only_yc;
      break;
  }
  return n;
}

function clearStep(step: StepKey, f: SubscriberFilters): SubscriberFilters {
  const n = { ...f };
  if (step === "cat") delete n.role_categories;
  if (step === "fam") delete n.role_families;
  if (step === "exp") delete n.experience_bands;
  if (step === "city") {
    delete n.cities;
    delete n.remote_ok;
  }
  if (step === "ctype") delete n.company_types;
  if (step === "extra") {
    delete n.only_hot;
    delete n.only_yc;
  }
  return n;
}

export function renderStep(step: StepKey, f: SubscriberFilters): { text: string; keyboard: InlineKeyboard } {
  const kb = new InlineKeyboard();
  if (step === "freq") {
    kb.text("⚡ Instant (after each crawl)", "fq:instant").row().text("☀️ Daily digest at 9:00 IST", "fq:daily").row().text("⬅️ Back", "st:extra");
    return { text: `<b>${STEP_TITLE.freq}</b>\n\nInstant alerts are paused between 22:00 and 08:00 IST.`, keyboard: kb };
  }
  const opts = STEP_OPTIONS[step];
  opts.forEach((o, i) => {
    kb.text(`${isSelected(step, o.value, f) ? "✅ " : ""}${o.label}`, `tg:${step}:${o.value}`);
    if (i % 2 === 1) kb.row();
  });
  if (opts.length % 2 === 1) kb.row();
  const idx = STEPS.indexOf(step);
  if (idx > 0) kb.text("⬅️ Back", `st:${STEPS[idx - 1]}`);
  kb.text("Any / clear", `cl:${step}`).text("Next ➡️", `st:${STEPS[idx + 1]}`);
  const hint = step === "cat" ? "\n\n<i>Nothing selected = Tech + Semi-tech.</i>" : "";
  return { text: `<b>${STEP_TITLE[step]}</b>${hint}`, keyboard: kb };
}

/* --------------------------------------------------------------- helpers */

const HTML = { parse_mode: "HTML" as const, link_preview_options: { is_disabled: true } };

async function getSub(db: AnyDb, ctx: Context): Promise<Subscriber | null> {
  const id = ctx.from?.id;
  if (!id) return null;
  const [s] = await db.select().from(subscribers).where(eq(subscribers.telegramUserId, id)).limit(1);
  return s ?? null;
}

async function saveFilters(db: AnyDb, subId: number, filters: SubscriberFilters, setupStep: string | null) {
  await db.update(subscribers).set({ filters, setupStep }).where(eq(subscribers.id, subId));
}

export async function latestJobsFor(db: AnyDb, sub: Pick<Subscriber, "id" | "filters">, limit = 10, offset = 0) {
  const rows = await db
    .select(jobCardColumns)
    .from(jobs)
    .innerJoin(companies, eq(companies.id, jobs.companyId))
    .where(
      andAll([
        ...filterConditions(sub.filters),
        notExists(
          db
            .select({ x: sql`1` })
            .from(jobFeedback)
            .where(and(eq(jobFeedback.subscriberId, sub.id), eq(jobFeedback.jobId, jobs.id), eq(jobFeedback.action, "not_relevant"))),
        ),
      ]),
    )
    .orderBy(desc(jobs.firstSeenAt), desc(jobs.id))
    .limit(limit)
    .offset(offset);
  return rows.map(toCard);
}

/* ------------------------------------------------------------------ bot */

export function createBot(opts: { token: string; db: AnyDb; adminId?: string | number | null; botInfo?: BotInfo }) {
  const { db } = opts;
  const bot = new Bot(opts.token, opts.botInfo ? { botInfo: opts.botInfo } : undefined);

  const needStart = (ctx: Context) => ctx.reply("Please send /start first to set up your job alerts.");

  bot.command("start", async (ctx) => {
    if (!ctx.from) return;
    const prefill = parseDeepLink(ctx.match);
    const [sub] = await db
      .insert(subscribers)
      .values({
        telegramUserId: ctx.from.id,
        telegramUsername: ctx.from.username ?? null,
        firstName: ctx.from.first_name ?? null,
        consentAt: new Date(),
        filters: prefill ?? {},
        setupStep: "cat",
      })
      .onConflictDoUpdate({
        target: subscribers.telegramUserId,
        set: {
          telegramUsername: ctx.from.username ?? null,
          firstName: ctx.from.first_name ?? null,
          paused: false,
          consentAt: sql`coalesce(${subscribers.consentAt}, now())`,
          ...(prefill ? { filters: prefill } : {}),
        },
      })
      .returning();
    if (!sub) return;

    await ctx.reply(
      [
        `👋 <b>Welcome to Job95${ctx.from.first_name ? `, ${ctx.from.first_name}` : ""}!</b>`,
        "",
        "<b>New jobs, before the rush.</b> We check employers' own hiring pages several times a day and alert you within hours of a job going live — so you can apply early. Every job links to the company's official apply page.",
        "",
        CONSENT_LINE,
      ].join("\n"),
      HTML,
    );

    if (prefill) {
      const kb = new InlineKeyboard().text("✅ Looks good", "st:freq").text("✏️ Customize", "st:cat");
      await ctx.reply(`We pre-filled your filters:\n\n${filtersSummary(sub.filters)}`, { ...HTML, reply_markup: kb });
    } else {
      const { text, keyboard } = renderStep("cat", sub.filters);
      await ctx.reply(`Let's set up your alerts (takes 30 seconds).\n\n${text}`, { ...HTML, reply_markup: keyboard });
    }
  });

  bot.command("help", (ctx) =>
    ctx.reply(
      [
        "<b>Job95</b> — fresh jobs from employers' own hiring systems, for India.",
        "",
        "/jobs — latest jobs for your filters",
        "/filters — view or change filters",
        "/saved — jobs you saved",
        "/pause, /resume — pause or resume alerts",
        "/stop — stop alerts",
        "/deleteme — delete all your data",
        "",
        "On every alert: <b>Apply</b> opens the official page, <b>Save</b> bookmarks it, <b>Not relevant</b> hides it.",
        siteUrl() ? `\n🌐 ${siteUrl()}` : "",
      ].join("\n"),
      HTML,
    ),
  );

  bot.command("filters", async (ctx) => {
    const sub = await getSub(db, ctx);
    if (!sub) return needStart(ctx);
    const kb = new InlineKeyboard().text("✏️ Edit filters", "st:cat").text("🔎 Show jobs", "mo:0");
    await ctx.reply(`<b>Your filters</b>\n\n${filtersSummary(sub.filters, sub.frequency)}${sub.paused ? "\n\n⏸ Alerts are paused — /resume" : ""}`, {
      ...HTML,
      reply_markup: kb,
    });
  });

  const sendJobsPage = async (ctx: Context, sub: Subscriber, offset: number) => {
    const page = await latestJobsFor(db, sub, 10, offset);
    if (!page.length) {
      await ctx.reply(offset ? "That's all for now. New jobs arrive every few hours 🙂" : "No open jobs match your filters right now. Try /filters to widen them.");
      return;
    }
    const kb = new InlineKeyboard();
    if (page.length === 10) kb.text("More ➡️", `mo:${offset + 10}`);
    if (siteUrl()) kb.url("🌐 Open Job95", `${siteUrl()}/`);
    const header = offset ? `<b>More jobs (${offset + 1}–${offset + page.length})</b>` : "<b>Latest jobs for you</b>";
    await ctx.reply(`${header}\n\n${page.map((j) => formatJobLine(j)).join("\n\n")}`, { ...HTML, reply_markup: kb });
  };

  bot.command("jobs", async (ctx) => {
    const sub = await getSub(db, ctx);
    if (!sub) return needStart(ctx);
    await sendJobsPage(ctx, sub, 0);
  });

  bot.command("saved", async (ctx) => {
    const sub = await getSub(db, ctx);
    if (!sub) return needStart(ctx);
    const rows = await db
      .select(jobCardColumns)
      .from(jobFeedback)
      .innerJoin(jobs, eq(jobs.id, jobFeedback.jobId))
      .innerJoin(companies, eq(companies.id, jobs.companyId))
      .where(and(eq(jobFeedback.subscriberId, sub.id), eq(jobFeedback.action, "save")))
      .orderBy(desc(jobFeedback.createdAt))
      .limit(20);
    if (!rows.length) return ctx.reply("You haven't saved any jobs yet. Tap 💾 Save on any alert.");
    await ctx.reply(`<b>Saved jobs</b>\n\n${rows.map((r) => formatJobLine(toCard(r))).join("\n\n")}`, HTML);
  });

  bot.command(["pause", "stop"], async (ctx) => {
    const sub = await getSub(db, ctx);
    if (!sub) return needStart(ctx);
    await db.update(subscribers).set({ paused: true }).where(eq(subscribers.id, sub.id));
    const stop = ctx.message?.text?.startsWith("/stop");
    await ctx.reply(
      stop
        ? "🛑 Alerts stopped. Send /resume anytime to restart, or /deleteme to delete all your data."
        : "⏸ Alerts paused. Send /resume to start again.",
    );
  });

  bot.command("resume", async (ctx) => {
    const sub = await getSub(db, ctx);
    if (!sub) return needStart(ctx);
    await db.update(subscribers).set({ paused: false, lastAlertAt: new Date() }).where(eq(subscribers.id, sub.id));
    await ctx.reply("▶️ Alerts resumed. You'll get new jobs from now on. /jobs shows the latest ones.");
  });

  bot.command("deleteme", async (ctx) => {
    const sub = await getSub(db, ctx);
    if (!sub) return ctx.reply("We don't have any data about you. 👍");
    const kb = new InlineKeyboard().text("🗑 Yes, delete everything", "del:yes").text("Cancel", "del:no");
    await ctx.reply("This deletes your Telegram ID, filters, saved jobs and alert history from Job95. Continue?", { reply_markup: kb });
  });

  bot.command("stats", async (ctx) => {
    if (!opts.adminId || String(ctx.from?.id) !== String(opts.adminId)) return; // silently ignore
    const runs = await db
      .select({ id: crawlRuns.id, kind: crawlRuns.kind, startedAt: crawlRuns.startedAt, finishedAt: crawlRuns.finishedAt, stats: crawlRuns.stats })
      .from(crawlRuns)
      .orderBy(desc(crawlRuns.id))
      .limit(5);
    const [counts] = await db
      .select({
        open: sql<number>`(select count(*)::int from jobs where status = 'open')`,
        today: sql<number>`(select count(*)::int from jobs where status = 'open' and first_seen_at > now() - interval '24 hours')`,
        companies: sql<number>`(select count(*)::int from companies where active)`,
        subs: sql<number>`(select count(*)::int from subscribers)`,
        active: sql<number>`(select count(*)::int from subscribers where not paused)`,
      })
      .from(sql`(select 1) x`);
    const fmt = (r: (typeof runs)[number]) => {
      const s = r.stats as Record<string, unknown>;
      const keys = ["companies_checked", "companies_failed", "new_jobs", "closed", "channel_posts", "alerts_sent", "errors"].filter((k) => s[k] !== undefined);
      return `#${r.id} ${r.kind} ${new Date(r.startedAt).toISOString().slice(5, 16).replace("T", " ")}${r.finishedAt ? "" : " (running)"}\n   ${keys.map((k) => `${k}=${s[k]}`).join(" ")}`;
    };
    await ctx.reply(
      [
        `<b>Job95 stats</b>`,
        `Open jobs: ${counts?.open} (new 24h: ${counts?.today})`,
        `Active companies: ${counts?.companies}`,
        `Subscribers: ${counts?.subs} (active ${counts?.active})`,
        "",
        "<b>Last runs (UTC)</b>",
        `<pre>${runs.map(fmt).join("\n")}</pre>`,
      ].join("\n"),
      HTML,
    );
  });

  /* ------------------------------------------------------- callbacks */

  bot.on("callback_query:data", async (ctx) => {
    const data = ctx.callbackQuery.data;
    const sub = await getSub(db, ctx);
    if (!sub) {
      await ctx.answerCallbackQuery({ text: "Please send /start first." });
      return;
    }
    const [kind, a, b] = data.split(":");

    const edit = async (text: string, keyboard?: InlineKeyboard) => {
      try {
        await ctx.editMessageText(text, { ...HTML, reply_markup: keyboard });
      } catch (err) {
        // "message is not modified" is harmless; anything else → send a fresh message
        if (!String(err).includes("not modified")) await ctx.reply(text, { ...HTML, reply_markup: keyboard });
      }
    };

    switch (kind) {
      case "st": {
        const step = a as StepKey;
        if (!STEPS.includes(step)) break;
        await saveFilters(db, sub.id, sub.filters, step);
        const { text, keyboard } = renderStep(step, sub.filters);
        await edit(text, keyboard);
        break;
      }
      case "tg": {
        const step = a as StepKey;
        if (!STEPS.includes(step) || !b) break;
        const filters = applyToggle(step, b, sub.filters);
        await saveFilters(db, sub.id, filters, step);
        const { text, keyboard } = renderStep(step, filters);
        await edit(text, keyboard);
        break;
      }
      case "cl": {
        const step = a as StepKey;
        if (!STEPS.includes(step)) break;
        const filters = clearStep(step, sub.filters);
        await saveFilters(db, sub.id, filters, step);
        const { text, keyboard } = renderStep(step, filters);
        await edit(text, keyboard);
        break;
      }
      case "fq": {
        const frequency = a === "daily" ? "daily" : "instant";
        await db
          .update(subscribers)
          .set({ frequency, setupStep: null, paused: false, lastAlertAt: sub.lastAlertAt ?? new Date() })
          .where(eq(subscribers.id, sub.id));
        await edit(`✅ <b>You're all set!</b>\n\n${filtersSummary(sub.filters, frequency)}\n\nChange anytime with /filters.`);
        await sendJobsPage(ctx, { ...sub, frequency }, 0);
        break;
      }
      case "mo": {
        await sendJobsPage(ctx, sub, Math.max(0, Number(a) || 0));
        break;
      }
      case "sv":
      case "nr": {
        const jobId = Number(a);
        if (!Number.isInteger(jobId)) break;
        await db
          .insert(jobFeedback)
          .values({ subscriberId: sub.id, jobId, action: kind === "sv" ? "save" : "not_relevant" })
          .onConflictDoNothing();
        await ctx.answerCallbackQuery({ text: kind === "sv" ? "Saved 💾 — see /saved" : "Got it — we'll hide this job." });
        return;
      }
      case "del": {
        if (a === "yes") {
          await db.delete(subscribers).where(eq(subscribers.id, sub.id));
          await edit("🗑 Done. All your Job95 data has been deleted. Send /start if you ever want alerts again.");
        } else {
          await edit("Cancelled — nothing was deleted.");
        }
        break;
      }
    }
    await ctx.answerCallbackQuery().catch(() => {});
  });

  bot.catch((err) => {
    console.error("bot error:", err.error);
  });

  return bot;
}

/** Inline keyboard for a single-job alert / channel post. */
export function jobKeyboard(job: { id: number; slug: string; applyUrl: string }, opts: { feedback: boolean }) {
  const kb = new InlineKeyboard().url("Apply ↗", withUtm(job.applyUrl));
  const more = jobPageUrl(job.slug);
  if (more) kb.url("More on Job95", more);
  if (opts.feedback) kb.row().text("💾 Save", `sv:${job.id}`).text("🙅 Not relevant", `nr:${job.id}`);
  return kb;
}
