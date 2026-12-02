import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "What data Job95 and its Telegram bot store, and how to delete it.",
  alternates: { canonical: "/privacy" },
};

export default function Privacy() {
  return (
    <div className="mx-auto max-w-3xl space-y-5 py-4 leading-7">
      <h1 className="text-3xl font-extrabold">Privacy policy</h1>
      <p className="muted text-sm">Last updated: December 2026</p>

      <h2 className="text-xl font-bold">Website</h2>
      <p>You can use the Job95 website without an account. We don&apos;t ask for your name, email or phone number, and we don&apos;t sell data.</p>

      <h2 className="text-xl font-bold">Telegram bot: what we store</h2>
      <p>When you start the Job95 bot, we store only what we need to send you job alerts:</p>
      <ul className="list-disc space-y-1 pl-6">
        <li>Your Telegram user ID, username and first name (as provided by Telegram)</li>
        <li>Your alert filters (roles, experience, cities, company types) and alert frequency</li>
        <li>Which jobs we already sent you, so you don&apos;t get duplicates</li>
        <li>Jobs you tap Save or Not relevant on (used to improve your alerts)</li>
        <li>The time you started the bot (your consent) and when we last alerted you</li>
      </ul>
      <p>We never see your phone number or your other chats, and we don&apos;t share your data with employers or anyone else.</p>

      <h2 className="text-xl font-bold">Stopping alerts and deleting your data</h2>
      <ul className="list-disc space-y-1 pl-6">
        <li><code>/pause</code> or <code>/stop</code> stops alerts. Your filters are kept so you can <code>/resume</code> later.</li>
        <li><code>/deleteme</code> permanently deletes your Telegram ID, filters, saved jobs and alert history from our database.</li>
        <li>If you block the bot, we stop sending messages automatically.</li>
      </ul>

      <h2 className="text-xl font-bold">Job data</h2>
      <p>
        Job listings come from employers&apos; public careers pages and applicant tracking systems. Applying happens on the employer&apos;s site, under their privacy policy,
        and Job95 never receives your application.
      </p>

      <h2 className="text-xl font-bold">Hosting</h2>
      <p>The site runs on Vercel and data is stored in a Neon Postgres database. Standard server logs (IP address, user agent) may be kept briefly for security.</p>
    </div>
  );
}
