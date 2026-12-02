/**
 * Discovery (runs twice a day). Grows the company list with no manual approval.
 *
 * Phase 1: seed list → verify ATS for any company not yet verified (retries unverified ones).
 * Phase 4 adds: Y Combinator import, funding-news pipeline, company-type classifier, page watchers.
 */
import { runSeed } from "./seed";

await runSeed();
