import { describe, expect, it } from "vitest";
import { matchesExp } from "./levels";

const job = (experienceMin: number | null, experienceBand = "unknown") => ({ experienceMin, experienceBand });

describe("experience levels", () => {
  it("fresher = fresher keyword or 0 years", () => {
    expect(matchesExp(job(0, "0-2"), "fresher")).toBe(true);
    expect(matchesExp(job(null, "fresher"), "fresher")).toBe(true);
    expect(matchesExp(job(1, "0-2"), "fresher")).toBe(false);
  });
  it("matches on the minimum required years", () => {
    expect(matchesExp(job(1), "0-1")).toBe(true);
    expect(matchesExp(job(1), "1-2")).toBe(true);
    expect(matchesExp(job(3), "2-3")).toBe(true);
    expect(matchesExp(job(3), "3-4")).toBe(true);
    expect(matchesExp(job(4), "3-4")).toBe(true);
    expect(matchesExp(job(5), "3-4")).toBe(false);
    expect(matchesExp(job(5), "5+")).toBe(true);
    expect(matchesExp(job(null), "1-2")).toBe(false);
  });
  it("early career covers fresher to 4 years", () => {
    expect(matchesExp(job(null, "fresher"), "early")).toBe(true);
    expect(matchesExp(job(4), "early")).toBe(true);
    expect(matchesExp(job(5), "early")).toBe(false);
  });
  it("old coarse bands still work", () => {
    expect(matchesExp(job(1), "0-2")).toBe(true);
    expect(matchesExp(job(4), "2-5")).toBe(true);
    expect(matchesExp(job(12), "10+")).toBe(true);
  });
});
