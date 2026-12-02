/**
 * Postgres client for long-running Node processes (worker / GitHub Actions).
 * Uses postgres-js over TCP against the Neon pooled endpoint.
 */
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { loadEnv, requireEnv } from "./env";
import * as schema from "./schema";

export function createNodeDb(url?: string) {
  loadEnv();
  const client = postgres(url ?? requireEnv("DATABASE_URL"), {
    max: 5,
    prepare: false, // required behind Neon's PgBouncer pooler
    connect_timeout: 30,
    idle_timeout: 20,
    onnotice: () => {},
  });
  const db = drizzle(client, { schema });
  return { db, client, close: () => client.end({ timeout: 5 }) };
}

export type NodeDb = ReturnType<typeof createNodeDb>["db"];
