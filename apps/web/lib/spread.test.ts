import { describe, expect, it } from "vitest";
import { spreadByKey } from "./spread";

describe("spreadByKey", () => {
  const ids = (s: string) => s.split("").map((c, i) => ({ c, i }));
  const run = (s: string) => spreadByKey(ids(s), (x) => x.c).map((x) => x.c).join("");
  it("breaks long runs from one company", () => {
    expect(run("AAAAABC")).toBe("AABAACA");
  });
  it("keeps order when there is nothing to interleave", () => {
    expect(run("AAAA")).toBe("AAAA");
    expect(run("ABCABC")).toBe("ABCABC");
  });
  it("keeps every item exactly once", () => {
    const out = spreadByKey(ids("AAABBBCCCAAA"), (x) => x.c);
    expect(out.map((x) => x.i).sort((a, b) => a - b)).toEqual([...Array(12).keys()]);
  });
});
