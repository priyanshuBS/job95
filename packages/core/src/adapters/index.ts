import type { Ats, AtsAdapter } from "../types";
import { ashby } from "./ashby";
import { greenhouse } from "./greenhouse";
import { lever } from "./lever";
import { smartrecruiters } from "./smartrecruiters";
import { workday } from "./workday";

export { ashby, greenhouse, lever, smartrecruiters, workday };
export { indiaFacet, parsePostedOn, workdayId } from "./workday";
export { srListUrl } from "./smartrecruiters";
export { ghJobsUrl } from "./greenhouse";
export { lvJobsUrl } from "./lever";
export { abJobsUrl } from "./ashby";

export const adapters: Partial<Record<Ats, AtsAdapter>> = { greenhouse, lever, ashby, smartrecruiters, workday };

export function getAdapter(ats: Ats): AtsAdapter | undefined {
  return adapters[ats];
}
