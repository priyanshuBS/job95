import { describe, expect, it } from "vitest";
import { amountToUsd, isIndiaFunding, normalizeCompanyName, parseFundingHeadline } from "./funding";
import { USD_TO_INR } from "./salary";

describe("parseFundingHeadline (real headlines)", () => {
  it("company raises $X in Series Y led by Z", () => {
    expect(parseFundingHeadline("FarMart raises $35M in Series C led by overseas impact funds - YourStory")).toMatchObject({
      company: "FarMart",
      amountUsd: 35_000_000,
      round: "Series C",
    });
  });
  it("strips descriptors before the name", () => {
    expect(parseFundingHeadline("India: Home loan startup Ambak raises $15m funding led by Z47, Quona - DealStreetAsia")).toMatchObject({
      company: "Ambak",
      amountUsd: 15_000_000,
      investors: ["Z47", "Quona"],
    });
    expect(parseFundingHeadline("Chip startup Nuvacore raises more than $200 million at $2.2 billion valuation to build new CPU")?.company).toBe("Nuvacore");
    expect(parseFundingHeadline("EV Startup Baaz Secures $5 Mn in Series B Funding - Indian Retailer")).toMatchObject({ company: "Baaz", round: "Series B" });
  });
  it("converts crore to USD", () => {
    const p = parseFundingHeadline("Anubal Fusion Bags ₹25 Cr To Advance Nuclear Fusion R&D");
    expect(p?.company).toBe("Anubal Fusion");
    expect(p?.amountUsd).toBe(Math.round(25e7 / USD_TO_INR));
  });
  it("handles 'X leads $Y round in Company'", () => {
    expect(parseFundingHeadline("Navam Capital leads $3 Mn Series A round in NeuralGarage - Entrackr")).toMatchObject({
      company: "NeuralGarage",
      amountUsd: 3_000_000,
      round: "Series A",
      investors: ["Navam Capital"],
    });
  });
  it("seed rounds and dotted names", () => {
    expect(parseFundingHeadline("XEBO.ai Raises $10.5 Million in Series A Funding to Expand Platform")?.company).toBe("XEBO.ai");
    expect(parseFundingHeadline("HandyPanda raises Rs 7.5 Cr seed funding led by Stargazer Fund")).toMatchObject({ company: "HandyPanda", round: "Seed" });
  });
  it("rejects possessive subjects and strips '-based'", () => {
    expect(parseFundingHeadline("Anthropic’s CFO Krishna Rao raises $75.2 Mn for new fund")).toBeNull();
    expect(parseFundingHeadline("Gurugram-based Baaz raises $5 Mn")?.company).toBe("Baaz");
  });
  it("drops implausible amounts for the round", () => {
    expect(parseFundingHeadline("Discovery Loop raises $1.2 billion in seed round")?.amountUsd).toBeNull();
  });
  it("keeps only Indian stories", () => {
    expect(isIndiaFunding("Ocean Atomics raises $75M seed", "techcrunch")).toBe(false);
    expect(isIndiaFunding("FarMart raises $35M", "yourstory")).toBe(true);
    expect(isIndiaFunding("Bengaluru startup X raises $2M", "techcrunch")).toBe(true);
  });
  it("ignores aggregates, plans and talks", () => {
    expect(parseFundingHeadline("From Finnable To M — Indian Startups Raised About $147 Mn This Week - Inc42")).toBeNull();
    expect(parseFundingHeadline("Indian startup funding rebounds 26% to $857 Mn in November")).toBeNull();
    expect(parseFundingHeadline("Akasa Air to raise funds from two global investors")).toBeNull();
  });
});

describe("helpers", () => {
  it("normalises names", () => {
    expect(normalizeCompanyName("Razorpay Software Pvt. Ltd.")).toBe("razorpaysoftware");
    expect(normalizeCompanyName("XEBO.ai")).toBe("xebo");
  });
  it("amounts", () => {
    expect(amountToUsd("$2.2 billion")).toBe(2_200_000_000);
    expect(amountToUsd("₹50 lakh")).toBe(Math.round(5e6 / USD_TO_INR));
    expect(amountToUsd("$5")).toBeNull();
  });
});
