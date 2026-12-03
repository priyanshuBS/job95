/**
 * Discovery (runs twice a day). Grows the company list with no manual approval:
 *  1. Seed list: verify any company whose job board isn't verified yet.
 *  2. Funding news: record rounds, mark funded companies "hot", add new companies.
 */
import { runFunding } from "./funding";
import { runSeed } from "./seed";

await runSeed();
await runFunding();
