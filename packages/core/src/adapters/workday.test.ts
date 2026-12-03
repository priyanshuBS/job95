import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { indiaFacet, parsePostedOn, workdayId } from "./workday";

const list = JSON.parse(readFileSync(new URL("./__fixtures__/workday-list.json", import.meta.url), "utf8"));

describe("workday", () => {
  it("finds the country-level India facet inside nested location groups", () => {
    expect(indiaFacet(list.facets)).toEqual({ locationHierarchy1: ["2fcb99c455831013ea52b82135ba3266"] });
  });
  it("falls back to every 'India, <city>' value in one facet", () => {
    const f = [{ facetParameter: "locations", values: [{ descriptor: "India, Pune", id: "a" }, { descriptor: "India, Chennai", id: "b" }, { descriptor: "Germany, Berlin", id: "c" }] }];
    expect(indiaFacet(f)).toEqual({ locations: ["a", "b"] });
  });
  it("returns null when the site has no India locations", () => {
    expect(indiaFacet([{ facetParameter: "locations", values: [{ descriptor: "USA, Austin", id: "x" }] }])).toBeNull();
  });
  it("parses relative posted dates", () => {
    const now = new Date("2026-12-04T00:00:00Z");
    expect(parsePostedOn("Posted Today", now)).toEqual(now);
    expect(parsePostedOn("Posted Yesterday", now)?.toISOString()).toBe("2026-12-03T00:00:00.000Z");
    expect(parsePostedOn("Posted 30+ Days Ago", now)?.toISOString()).toBe("2026-11-04T00:00:00.000Z");
    expect(parsePostedOn(null, now)).toBeNull();
  });
  it("uses the requisition id as the stable id", () => {
    expect(workdayId("/job/India-Pune/Manager_JR2024696")).toBe("JR2024696");
  });
});
