/** Print a quick health summary of the database (companies, jobs, tags, last runs). */
import { createNodeDb } from "@job95/db/node";

const { client, close } = createNodeDb();
const sample = process.argv.find((a) => a.startsWith("--sample="))?.split("=")[1];
try {
  const [c] = await client`
    select count(*)::int as total,
           count(*) filter (where active)::int as active,
           (select count(distinct company_id)::int from company_ats where verified_at is not null) as verified,
           (select count(distinct company_id)::int from jobs where status = 'open') as with_open_jobs
    from companies`;
  console.log("companies:", c);
  console.log("ats:", await client`select ats, count(*)::int from company_ats where verified_at is not null group by 1 order by 2 desc`);
  console.log("jobs by status:", await client`select status, count(*)::int from jobs group by 1 order by 2 desc`);
  console.log("open by category:", await client`select role_category, count(*)::int from jobs where status='open' group by 1 order by 2 desc`);
  console.log("open by band:", await client`select experience_band, count(*)::int from jobs where status='open' group by 1 order by 2 desc`);
  console.log("top cities:", await client`select unnest(city_normalized) city, count(*)::int from jobs where status='open' group by 1 order by 2 desc limit 10`);
  console.log("reject reasons:", await client`select reject_reason, count(*)::int from jobs where status='rejected' group by 1 order by 2 desc`);
  console.log("last runs:", await client`select id, kind, started_at, finished_at, stats from crawl_runs order by id desc limit 3`);
  if (sample) {
    const rows = await client`
      select j.title, c.name company, j.city_normalized, j.is_remote, j.experience_band, j.role_category, j.role_family,
             j.skills, j.salary_min_inr, j.salary_max_inr, j.posted_at, j.status, j.reject_reason
      from jobs j join companies c on c.id = j.company_id
      where c.slug = ${sample} or ${sample} = 'all'
      order by j.id desc limit 25`;
    console.table(rows.map((r) => ({ ...r, skills: (r.skills as string[]).slice(0, 5).join(","), title: String(r.title).slice(0, 45) })));
  }
} finally {
  await close();
}
