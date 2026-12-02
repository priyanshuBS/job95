import type { Ats, AtsAdapter } from "../types";
import { ashby } from "./ashby";
import { greenhouse } from "./greenhouse";
import { lever } from "./lever";

export { ashby, greenhouse, lever };
export { ghJobsUrl } from "./greenhouse";
export { lvJobsUrl } from "./lever";
export { abJobsUrl } from "./ashby";

export const adapters: Partial<Record<Ats, AtsAdapter>> = { greenhouse, lever, ashby };

export function getAdapter(ats: Ats): AtsAdapter | undefined {
  return adapters[ats];
}
