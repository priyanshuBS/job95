/**
 * Serverless Postgres client for Vercel (Next.js routes / server components).
 * Uses Neon's HTTP driver — one HTTPS round-trip per query, no connection to manage.
 */
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

let cached: ReturnType<typeof make> | undefined;

function make(url: string) {
  return drizzle(neon(url), { schema });
}

export function getHttpDb(url = process.env.DATABASE_URL) {
  if (!url) throw new Error("Missing DATABASE_URL");
  cached ??= make(url);
  return cached;
}

export type HttpDb = ReturnType<typeof make>;
