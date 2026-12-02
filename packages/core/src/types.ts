import type { Ats, AtsConfig, CompanyType, ExperienceBand, RoleCategory, WorkplaceType } from "@job95/db/schema";

export type { Ats, AtsConfig, CompanyType, ExperienceBand, RoleCategory, WorkplaceType };

/** What every ATS adapter returns — raw-ish but uniform. */
export type RawJob = {
  externalId: string;
  title: string;
  descriptionHtml?: string | null;
  descriptionText?: string | null;
  applyUrl: string;
  locations: string[];
  /** ISO-3166 alpha-2 codes if the source gives them. */
  countryCodes?: string[];
  isRemote?: boolean | null;
  workplaceType?: WorkplaceType | null;
  employmentType?: string | null;
  department?: string | null;
  postedAt?: Date | null;
  salaryText?: string | null;
};

export type AtsTarget = { ats: Ats; slug: string; config?: AtsConfig };

export type CompanyContext = {
  id?: number;
  name: string;
  slug?: string;
  domain?: string | null;
  companyType?: CompanyType;
  indiaPresence?: boolean;
};

export type AtsAdapter = {
  ats: Ats;
  fetchJobs(target: AtsTarget): Promise<RawJob[]>;
};
