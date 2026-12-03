import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE = "j95_admin";

function adminToken(): string | null {
  const t = process.env.ADMIN_TOKEN?.trim().replace(/^["']|["']$/g, "");
  return t ? t : null;
}

/** Cookie value = HMAC(token). Changing ADMIN_TOKEN logs every session out. */
export function sessionValue(): string | null {
  const t = adminToken();
  return t ? createHmac("sha256", t).update("job95-admin-session-v1").digest("hex") : null;
}

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function tokenMatches(input: string): boolean {
  const t = adminToken();
  return Boolean(t) && safeEqual(input.trim(), t as string);
}

export async function isAdmin(): Promise<boolean> {
  const expected = sessionValue();
  if (!expected) return false;
  const got = (await cookies()).get(ADMIN_COOKIE)?.value;
  return Boolean(got) && safeEqual(got as string, expected);
}

/* Login attempt throttle (per server instance): 5 tries per 10 minutes per IP. */
const attempts = new Map<string, { n: number; reset: number }>();
export function loginThrottled(ip: string): boolean {
  const now = Date.now();
  const a = attempts.get(ip);
  if (!a || a.reset < now) {
    attempts.set(ip, { n: 1, reset: now + 10 * 60_000 });
    return false;
  }
  a.n++;
  return a.n > 5;
}
