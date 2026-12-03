import { describe, expect, it } from "vitest";
import { jobSnippet } from "./snippet";

describe("jobSnippet", () => {
  it("prefers the role section over company boilerplate", () => {
    const d =
      "About Groww:\nWe are a leading investing platform founded in 2016.\n\nAbout the role:\nYou will build low-latency trading systems used by millions of investors.\n• Own services end to end";
    expect(jobSnippet(d)).toBe("You will build low-latency trading systems used by millions of investors. Own services end to end.");
  });
  it("handles inline headings", () => {
    expect(jobSnippet("What you'll do: Design and ship features for our mobile app used across India.")).toBe(
      "Design and ship features for our mobile app used across India.",
    );
  });
  it("falls back to the first real paragraph", () => {
    expect(jobSnippet("Location: Pune\nWe need a data analyst to turn messy sales data into clear weekly dashboards.")).toBe(
      "We need a data analyst to turn messy sales data into clear weekly dashboards.",
    );
  });
  it("clips long text at a word boundary", () => {
    const s = jobSnippet("About the role: " + "build reliable systems ".repeat(30), 80) as string;
    expect(s.length).toBeLessThanOrEqual(81);
    expect(s.endsWith("…")).toBe(true);
  });
  it("returns null for empty or useless text", () => {
    expect(jobSnippet("")).toBeNull();
    expect(jobSnippet("Apply: link\nJob ID: 123")).toBeNull();
  });
});
