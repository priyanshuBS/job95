import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin";

export const metadata: Metadata = { title: "Admin sign in", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const MESSAGES: Record<string, string> = {
  bad: "That token isn't right.",
  wait: "Too many attempts. Try again in 10 minutes.",
  off: "Admin is disabled: set ADMIN_TOKEN in the environment.",
};

export default async function AdminLogin({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  if (await isAdmin()) redirect("/admin");
  const { e } = await searchParams;
  const msg = e ? MESSAGES[e] : null;
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-sm flex-col justify-center px-4 py-16">
      <h1 className="text-2xl font-bold tracking-tight">Admin sign in</h1>
      <p className="mt-1 text-sm text-muted">Enter your admin token to see site analytics.</p>
      <form action="/api/admin/login" method="post" className="mt-6 space-y-3">
        <label className="block">
          <span className="text-sm font-semibold">Admin token</span>
          <input
            type="password"
            name="token"
            required
            autoComplete="current-password"
            className="mt-1.5 h-11 w-full rounded-lg px-3 text-base"
            autoFocus
          />
        </label>
        {msg && (
          <p role="alert" className="rounded-lg bg-hot-soft px-3 py-2 text-sm font-medium text-hot-text">
            {msg}
          </p>
        )}
        <button type="submit" className="btn-primary h-11 w-full rounded-lg font-semibold">
          Sign in
        </button>
      </form>
    </div>
  );
}
