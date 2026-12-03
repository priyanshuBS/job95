import { describe, expect, it } from "vitest";
import { companyDomain, parseMtf, pickYc } from "./importCompanies";

describe("company importers", () => {
  it("never treats job boards or hiring-system hosts as a company website", () => {
    expect(companyDomain("https://careers.acme.co.in/jobs")).toBe("acme.co.in");
    expect(companyDomain("https://angel.co/company/abstract/jobs")).toBeNull();
    expect(companyDomain("https://www.naukri.com/acme-jobs")).toBeNull();
    expect(companyDomain("https://boards.greenhouse.io/acme")).toBeNull();
  });
  it("parses moreThanFAANGM links and drops job-board careers links", () => {
    const md = `<a href="https://www.acko.com/careers/jobs/">Acko</a><a href="https://angel.co/company/abstract/jobs">Abstract</a><a href="https://img.shields.io/x">badge</a>`;
    const out = parseMtf(md);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ name: "Acko", domain: "acko.com", careersUrl: "https://www.acko.com/careers/jobs/" });
  });
  it("keeps active YC companies in India and hiring remote-friendly ones", () => {
    const out = pickYc([
      { name: "A", website: "https://a.in", regions: ["India"], status: "Active" },
      { name: "B", website: "https://b.com", regions: ["Remote"], status: "Active", isHiring: true, team_size: 40 },
      { name: "C", website: "https://c.com", regions: ["Remote"], status: "Active", isHiring: false, team_size: 40 },
      { name: "D", website: "https://d.in", regions: ["India"], status: "Inactive" },
    ]);
    expect(out.map((c) => [c.name, c.hq])).toEqual([["A", "IN"], ["B", null]]);
  });
});
