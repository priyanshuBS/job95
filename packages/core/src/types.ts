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
  /** Adapter returned list data only (no description) — don't overwrite stored content. */
  partial?: boolean;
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

export type FetchJobsOptions = {
  /** External ids already in the DB — lets adapters skip expensive detail calls. */
  knownIds?: Set<string>;
};

export type AtsAdapter = {
  ats: Ats;
  fetchJobs(target: AtsTarget, opts?: FetchJobsOptions): Promise<RawJob[]>;
};
