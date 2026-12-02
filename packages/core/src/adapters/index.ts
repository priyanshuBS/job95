import type { Ats, AtsAdapter } from "../types";
import { ashby } from "./ashby";
import { greenhouse } from "./greenhouse";
import { lever } from "./lever";
import { smartrecruiters } from "./smartrecruiters";

export { ashby, greenhouse, lever, smartrecruiters };
export { srListUrl } from "./smartrecruiters";
export { ghJobsUrl } from "./greenhouse";
export { lvJobsUrl } from "./lever";
export { abJobsUrl } from "./ashby";

export const adapters: Partial<Record<Ats, AtsAdapter>> = { greenhouse, lever, ashby, smartrecruiters };

export function getAdapter(ats: Ats): AtsAdapter | undefined {
  return adapters[ats];
}
