/** Apply migrations using the DIRECT (unpooled) Neon connection. */
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { fileURLToPath } from "node:url";
import postgres from "postgres";
import { loadEnv } from "./env";

loadEnv();
const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) throw new Error("Missing DATABASE_URL_UNPOOLED / DATABASE_URL");

const client = postgres(url, { max: 1, onnotice: () => {} });
const migrationsFolder = fileURLToPath(new URL("../drizzle", import.meta.url));

try {
  await migrate(drizzle(client), { migrationsFolder });
  console.log("✅ migrations applied");
} finally {
  await client.end();
}
