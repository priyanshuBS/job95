import { describe, expect, it } from "vitest";
import { jobLinks, workdayIndiaCount, workdaySitesFromRobots } from "./atsDetect";

describe("ATS detector helpers", () => {
  it("reads Workday career sites from robots.txt and skips internal ones", () => {
    const robots = "User-agent: *\nAllow: /CorporateCareers/\nAllow: /Campus/\nAllow: /ContractorConversion/\nDisallow: /talentcommunity/\nAllow: /NVIDIAExternalCareerSiteResearch/";
    expect(workdaySitesFromRobots(robots)).toEqual(["CorporateCareers", "Campus"]);
  });
  it("counts India jobs from Workday facets", () => {
    expect(workdayIndiaCount([{ values: [{ descriptor: "Locations", values: [{ descriptor: "India", count: 230 }, { descriptor: "Germany", count: 9 }] }] }])).toBe(230);
    expect(workdayIndiaCount([{ values: [{ descriptor: "India, Pune", count: 4 }, { descriptor: "India, Bengaluru", count: 6 }] }])).toBe(10);
    expect(workdayIndiaCount([{ values: [{ descriptor: "USA", count: 4 }] }])).toBe(0);
  });
  it("follows same-site 'open positions' links only", () => {
    const html = `<a href="/careers/openings">See all</a><a href="https://foo.com/about">About</a>
      <a href="https://jobs.foo.com/list"><span>View open roles</span></a><a href="https://other.com/x">Open positions</a>`;
    expect(jobLinks(html, "https://www.foo.com/careers")).toEqual(["https://www.foo.com/careers/openings", "https://jobs.foo.com/list"]);
  });
});

describe("acceptCandidate", () => {
  it("rejects guessed Lever/Ashby boards for large employers", async () => {
    const { acceptCandidate } = await import("./atsDetect");
    const v = { ats: "ashby" as const, slug: "analog", config: {}, evidence: "guess", jobCount: 27, indiaJobCount: 2 };
    expect(acceptCandidate(v, { name: "Analog Devices", tryWorkday: true })).toBe(false);
    expect(acceptCandidate(v, { name: "Analog", tryWorkday: false })).toBe(true);
  });
});
