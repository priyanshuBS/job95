/** Quick DB sanity check: lists tables and confirms the search trigger exists. */
import { createNodeDb } from "./node";

const { client, close } = createNodeDb();
try {
  const rows = await client`select table_name from information_schema.tables where table_schema = 'public' order by 1`;
  console.log("tables:", rows.map((r) => r.table_name).join(", "));
  const tg = await client`select 1 from pg_trigger where tgname = 'jobs_search_vector_trg'`;
  console.log("search trigger:", tg.length === 1 ? "present" : "MISSING");
} finally {
  await close();
}
