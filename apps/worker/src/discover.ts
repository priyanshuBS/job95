/**
 * Discovery (runs twice a day). Grows the company list with no manual approval:
 *  1. Seed list: verify any company whose job board isn't verified yet.
 *  2. Funding news: record rounds, mark funded companies "hot", add new companies.
 *  3. Company lists (YC, moreThanFAANGM, India tech centres, funded): find each company's own job feed.
 */
import { runFunding } from "./funding";
import { runImport } from "./importCompanies";
import { runSeed } from "./seed";

await runSeed();
await runFunding();
await runImport({ max: Number(process.env.IMPORT_MAX_PER_RUN) || 120 });
