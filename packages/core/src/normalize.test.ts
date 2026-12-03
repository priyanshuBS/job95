import { describe, expect, it } from "vitest";
import { acceptCandidate, extractAtsCandidates, slugGuesses, type VerifiedAts } from "./atsDetect";
import { enrichJob, withUtm } from "./enrich";
import { bandFor, parseExperience, yearsFromText } from "./experience";
import { classifyLocation } from "./location";
import { isAllowedByRules, parseRobots } from "./robots";
import { classifyRole } from "./role";
import { formatSalaryInr, parseSalary, USD_TO_INR } from "./salary";
import { registrableDomain, scamCheck } from "./scam";
import { extractSkills } from "./skills";
import { htmlToText, normalizeTitle, slugify } from "./text";

describe("location", () => {
  const loc = (locations: string[], extra: Partial<Parameters<typeof classifyLocation>[0]> = {}) =>
    classifyLocation({ locations, ...extra });

  it("normalises Indian city aliases", () => {
    expect(loc(["Bangalore, Karnataka, India"]).cities).toEqual(["bengaluru"]);
    expect(loc(["Gurgaon"]).cities).toEqual(["gurugram"]);
    expect(loc(["Bombay"]).cities).toEqual(["mumbai"]);
    expect(loc(["Madras"]).cities).toEqual(["chennai"]);
    expect(loc(["Calcutta"]).cities).toEqual(["kolkata"]);
    expect(loc(["New Delhi"]).cities).toEqual(["delhi"]);
    expect(loc(["Cochin"]).cities).toEqual(["kochi"]);
    expect(loc(["Bengaluru-VTP, India"]).cities).toEqual(["bengaluru"]);
  });

  it("keeps India and drops other countries", () => {
    expect(loc(["Hyderabad, Telangana"]).keep).toBe(true);
    expect(loc(["India"]).country).toBe("IN");
    expect(loc(["San Francisco, CA"]).keep).toBe(false);
    expect(loc(["Indianapolis, Indiana"]).keep).toBe(false);
    expect(loc(["Singapore"], { countryCodes: ["SG"] }).keep).toBe(false);
    expect(loc([], { countryCodes: ["IN"] }).keep).toBe(true);
  });

  it("handles remote scopes", () => {
    expect(loc(["Remote - India"]).keep).toBe(true);
    expect(loc(["Remote - India"]).isRemote).toBe(true);
    expect(loc(["Remote (APAC)"]).keep).toBe(true);
    expect(loc(["Anywhere"]).keep).toBe(true);
    expect(loc(["Remote - US"]).keep).toBe(false);
    expect(loc(["Remote, EMEA"]).keep).toBe(false);
    expect(loc(["Remote"]).keep).toBe(false);
    expect(loc(["Remote"], { indiaPresence: true }).keep).toBe(true);
  });

  it("multi-location jobs including India are kept", () => {
    const r = loc(["London, UK", "Pune, India"]);
    expect(r.keep).toBe(true);
    expect(r.cities).toEqual(["pune"]);
  });
});

describe("experience", () => {
  it("detects freshers from title", () => {
    expect(parseExperience("Software Engineering Intern").band).toBe("fresher");
    expect(parseExperience("Graduate Engineer Trainee - 2025 Batch").band).toBe("fresher");
    expect(parseExperience("New Grad Software Engineer").fresherFriendly).toBe(true);
  });

  it("reads explicit year ranges", () => {
    const r = parseExperience("Backend Engineer", "We need 2-4 years of experience in Go.");
    expect([r.min, r.max, r.band]).toEqual([2, 4, "2-5"]);
    expect(parseExperience("Engineer", "5+ years of professional experience").band).toBe("5-10");
    expect(parseExperience("Engineer", "Minimum 0-1 years experience. Freshers welcome").band).toBe("fresher");
    expect(parseExperience("Engineer", "1+ yrs hands-on experience").fresherFriendly).toBe(true);
  });

  it("prefers the most lenient requirement", () => {
    expect(parseExperience("Engineer", "3+ years experience required; 6+ years experience preferred").min).toBe(3);
  });

  it("ignores company-age numbers", () => {
    expect(parseExperience("Engineer", "With 25 years of history serving customers").band).toBe("unknown");
  });

  it("falls back to title seniority", () => {
    expect(parseExperience("Senior Software Engineer").band).toBe("5-10");
    expect(parseExperience("Staff Engineer").band).toBe("5-10");
    expect(parseExperience("Principal Engineer").band).toBe("10+");
    expect(parseExperience("SDE 1").band).toBe("0-2");
    expect(parseExperience("SDE-II").band).toBe("2-5");
    expect(parseExperience("Software Engineer I").band).toBe("0-2");
    expect(parseExperience("Associate Product Manager").band).toBe("0-2");
    expect(parseExperience("Software Engineer").band).toBe("unknown");
    expect(parseExperience("Account Manager").band).toBe("unknown");
  });

  it("bands", () => {
    expect(bandFor(0, 1)).toBe("fresher");
    expect(bandFor(1, 3)).toBe("0-2");
    expect(bandFor(12, null)).toBe("10+");
    expect(bandFor(null, null)).toBe("unknown");
  });
});

describe("role", () => {
  const cases: Array<[string, string, string]> = [
    ["Backend Engineer (SDE-1)", "tech", "backend"],
    ["Senior Frontend Developer", "tech", "frontend"],
    ["Full Stack Engineer", "tech", "fullstack"],
    ["Android Developer", "tech", "mobile"],
    ["Data Scientist", "tech", "data"],
    ["Machine Learning Engineer", "tech", "ml"],
    ["Site Reliability Engineer", "tech", "devops"],
    ["SDET II", "tech", "qa"],
    ["Security Engineer", "tech", "security"],
    ["Software Engineer", "tech", "swe"],
    ["Engineering Manager", "tech", "swe"],
    ["Financial Software Engineer", "tech", "swe"],
    ["Product Manager", "semi_tech", "product"],
    ["Associate Product Manager", "semi_tech", "product"],
    ["Product Designer", "semi_tech", "design"],
    ["UI/UX Designer", "semi_tech", "design"],
    ["Business Analyst", "semi_tech", "analyst"],
    ["Data Analyst", "semi_tech", "analyst"],
    ["Technical Support Engineer", "semi_tech", "support"],
    ["Solutions Engineer", "semi_tech", "sales_eng"],
    ["Technical Writer", "semi_tech", "tech_writer"],
    ["IT Support Specialist", "semi_tech", "it_support"],
    ["Product Marketing Manager", "non_tech", "other"],
    ["Account Executive", "non_tech", "other"],
    ["Talent Acquisition Partner", "non_tech", "other"],
    ["Financial Analyst", "non_tech", "other"],
    ["Business Development- Lead Generation (Outbound- International)", "non_tech", "other"],
    ["Sales Engineer - Public Sector", "semi_tech", "sales_eng"],
    ["Customer Success Manager", "non_tech", "other"],
    ["Senior Executive Assistant - EPD Leadership", "non_tech", "other"],
    ["Chief of Staff, Engineering", "non_tech", "other"],
    ["Process Associate", "non_tech", "other"],
    ["Customer Service Executive - Voice Process", "non_tech", "other"],
  ];
  it.each(cases)("%s → %s/%s", (title, cat, fam) => {
    expect(classifyRole(title)).toEqual({ category: cat, family: fam });
  });

  it("uses department as fallback", () => {
    expect(classifyRole("Member, Platform Team", "Engineering").category).toBe("tech");
    expect(classifyRole("Associate, Outbound", "Business Development").category).toBe("non_tech");
  });
});

describe("skills", () => {
  it("extracts tricky names", () => {
    const s = extractSkills("Backend Engineer", "Requirements:\n• Strong in C++ and C#\n• Node.js, React and PostgreSQL\n• AWS, Docker, Kubernetes (k8s)");
    expect(s).toEqual(expect.arrayContaining(["C++", "C#", "Node.js", "React", "PostgreSQL", "AWS", "Docker", "Kubernetes"]));
  });
  it("does not match Go in ordinary prose", () => {
    expect(extractSkills("Engineer", "We go above and beyond for customers.")).not.toContain("Go");
    expect(extractSkills("Golang Developer", "")).toContain("Go");
  });
  it("does not read C++ lambdas as AWS Lambda", () => {
    expect(extractSkills("C++ Developer", "Skills: modern C++, templates and lambda expressions")).not.toContain("Serverless");
    expect(extractSkills("Cloud Engineer", "Skills: AWS Lambda, DynamoDB")).toContain("Serverless");
  });
  it("does not match Java inside JavaScript", () => {
    const s = extractSkills("Frontend Engineer", "Skills: JavaScript, TypeScript");
    expect(s).toContain("JavaScript");
    expect(s).not.toContain("Java");
  });
});

describe("salary", () => {
  it("parses LPA ranges", () => {
    expect(parseSalary("₹18 - 25 LPA")).toMatchObject({ min: 1_800_000, max: 2_500_000 });
    expect(parseSalary("CTC: 12-18 LPA", { requireContext: true })).toMatchObject({ min: 1_200_000, max: 1_800_000 });
  });
  it("parses Indian digit grouping", () => {
    expect(parseSalary("INR 12,00,000 - 18,00,000")).toMatchObject({ min: 1_200_000, max: 1_800_000 });
  });
  it("parses lakhs and monthly stipends", () => {
    expect(parseSalary("Salary: Rs. 8 lakhs per annum", { requireContext: true })).toMatchObject({ min: 800_000 });
    expect(parseSalary("Stipend: ₹40,000 per month", { requireContext: true })).toMatchObject({ min: 480_000 });
  });
  it("converts USD with K suffix", () => {
    expect(parseSalary("$120K – $150K")).toMatchObject({ min: 120_000 * USD_TO_INR, max: 150_000 * USD_TO_INR });
  });
  it("parses Ashby-style summaries", () => {
    expect(parseSalary("₹2.5M – ₹4M • Offers Equity")).toMatchObject({ min: 2_500_000, max: 4_000_000 });
  });
  it("ignores funding amounts", () => {
    expect(parseSalary("We raised $50M in Series B funding. Competitive salary.", { requireContext: true }).min).toBeNull();
  });
  it("can ignore foreign-currency (pay-transparency) ranges", () => {
    expect(parseSalary("$285,000 - $395,000 USD", { inrOnly: true }).min).toBeNull();
    expect(parseSalary("₹18 - 25 LPA", { inrOnly: true }).min).toBe(1_800_000);
  });
  it("formats", () => {
    expect(formatSalaryInr(1_800_000, 2_500_000)).toBe("₹18–25 LPA");
    expect(formatSalaryInr(450_000, 450_000)).toBe("₹4.5 LPA");
    expect(formatSalaryInr(12_000_000, 15_000_000)).toBe("₹1.2–1.5 Cr");
  });
});

describe("scam filter", () => {
  const base = { title: "Backend Engineer", applyUrl: "https://boards.greenhouse.io/acme/jobs/1", description: "Build APIs." };
  it("passes normal jobs", () => {
    expect(scamCheck(base)).toBeNull();
  });
  it("rejects missing fields", () => {
    expect(scamCheck({ ...base, title: "" })).toBe("missing_title");
    expect(scamCheck({ ...base, applyUrl: "" })).toBe("missing_apply_url");
  });
  it("rejects fees but not disclaimers", () => {
    expect(scamCheck({ ...base, description: "A refundable security deposit of Rs 2000 is required." })).toBe("asks_for_fee");
    expect(scamCheck({ ...base, description: "We never ask candidates for a registration fee or deposit." })).toBeNull();
  });
  it("ignores fees that are part of the job itself", () => {
    expect(scamCheck({ ...base, description: "Model monthly interest accruals, processing fee (PF) yields and FLDG provisions." })).toBeNull();
  });
  it("rejects earn-per-task and WhatsApp-only", () => {
    expect(scamCheck({ ...base, description: "Earn ₹5000 per day from home!" })).toBe("earn_per_task");
    expect(scamCheck({ ...base, description: "Contact HR on WhatsApp +91 98765 43210" })).toBe("chat_app_contact");
  });
  it("rejects freemail recruiters for big brands only", () => {
    const d = { ...base, description: "Send CV to hr.acme@gmail.com" };
    expect(scamCheck({ ...d, companyType: "mnc" })).toBe("freemail_recruiter");
    expect(scamCheck({ ...d, companyType: "startup" })).toBeNull();
  });
  it("checks apply domain for untrusted sources", () => {
    const j = { ...base, applyUrl: "https://apply-now-jobs.xyz/acme", companyDomain: "acme.com" };
    expect(scamCheck(j)).toBe("apply_domain_mismatch");
    expect(scamCheck({ ...j, applyUrl: "https://careers.acme.com/1" })).toBeNull();
    expect(scamCheck({ ...j, trustedSource: true })).toBeNull();
  });
  it("registrable domains", () => {
    expect(registrableDomain("careers.foo.co.in")).toBe("foo.co.in");
    expect(registrableDomain("www.stripe.com")).toBe("stripe.com");
  });
});

describe("text", () => {
  it("keeps every letter and digit (regression: whitespace class once ate 'a' and '0')", () => {
    expect(htmlToText("<p>Merchant&nbsp;Loans\tand 10 years</p>")).toBe("Merchant Loans and 10 years");
  });
  it("decodes greenhouse double-escaped html", () => {
    expect(htmlToText("&lt;div&gt;&lt;strong&gt;About&lt;/strong&gt; us&amp;co&lt;/div&gt;")).toBe("About us&co");
  });
  it("slugifies", () => {
    expect(slugify("Backend Engineer (SDE-1) — Razorpay")).toBe("backend-engineer-sde-1-razorpay");
  });
  it("normalises titles", () => {
    expect(normalizeTitle("Sr. Backend Eng.")).toBe("senior backend engineer");
  });
  it("adds utm safely", () => {
    expect(withUtm("https://jobs.lever.co/acme/123")).toBe("https://jobs.lever.co/acme/123?utm_source=job95");
    expect(withUtm("https://x.com/a?token=abc")).toBe("https://x.com/a?token=abc");
  });
});

describe("ats detection helpers", () => {
  it("extracts candidates from html", () => {
    const html = `
      <iframe src="https://boards.greenhouse.io/embed/job_board?for=acme"></iframe>
      <a href="https://jobs.lever.co/beta-co/abc">x</a>
      <a href="https://jobs.ashbyhq.com/Gamma">y</a>
      <a href="https://job-boards.eu.greenhouse.io/groww/jobs/1">z</a>
      <a href="https://nvidia.wd5.myworkdayjobs.com/en-US/NVIDIAExternalCareerSite">w</a>`;
    const c = extractAtsCandidates(html).map((x) => `${x.ats}:${x.slug}`);
    expect(c).toEqual(
      expect.arrayContaining(["greenhouse:acme", "lever:beta-co", "ashby:Gamma", "greenhouse:groww", "workday:nvidia/NVIDIAExternalCareerSite"]),
    );
  });
  it("rejects colliding slug guesses", () => {
    const v = (o: Partial<VerifiedAts>): VerifiedAts => ({ ats: "greenhouse", slug: "clear", config: {}, evidence: "guess", jobCount: 59, indiaJobCount: 0, boardName: "CLEAR", ...o });
    // Indian company, guessed board has no India jobs → probably a different company
    expect(acceptCandidate(v({}), { name: "Clear", hq: "IN" })).toBe(false);
    expect(acceptCandidate(v({ indiaJobCount: 12 }), { name: "Clear", hq: "IN" })).toBe(true);
    // Board name must match
    expect(acceptCandidate(v({ boardName: "Pinecone Systems", slug: "pine" }), { name: "Acme", hq: "US" })).toBe(false);
    // Hints and careers-page evidence are trusted
    expect(acceptCandidate(v({ evidence: "hint" }), { name: "Clear", hq: "IN" })).toBe(true);
  });
  it("guesses slugs", () => {
    expect(slugGuesses("Acme Technologies Pvt Ltd", "acme.io")).toEqual(expect.arrayContaining(["acme", "acmetechnologiespvtltd"]));
  });
});

describe("robots", () => {
  it("respects disallow and allow", () => {
    const r = parseRobots("User-agent: *\nDisallow: /private\nAllow: /private/careers\n");
    expect(isAllowedByRules(r, "/careers")).toBe(true);
    expect(isAllowedByRules(r, "/private/x")).toBe(false);
    expect(isAllowedByRules(r, "/private/careers")).toBe(true);
  });
  it("uses agent-specific group", () => {
    const r = parseRobots("User-agent: Job95Bot\nDisallow: /\n\nUser-agent: *\nDisallow:\n");
    expect(isAllowedByRules(r, "/careers")).toBe(false);
  });
});

describe("enrichJob", () => {
  it("produces a full row", () => {
    const e = enrichJob(
      {
        externalId: "123",
        title: "Backend Engineer (SDE-1)",
        descriptionHtml: "<p>1-3 years of experience with Go and PostgreSQL. CTC: ₹18 - 25 LPA</p>",
        applyUrl: "https://jobs.lever.co/razorpay/123",
        locations: ["Bangalore"],
        postedAt: new Date("2026-12-01T00:00:00Z"),
      },
      "lever",
      { id: 1, name: "Razorpay", slug: "razorpay", companyType: "product" },
    );
    expect(e).toMatchObject({
      inScope: true,
      cityNormalized: ["bengaluru"],
      country: "IN",
      roleCategory: "tech",
      roleFamily: "backend",
      experienceBand: "0-2",
      isFresherFriendly: true,
      salaryMinInr: 1_800_000,
      salaryMaxInr: 2_500_000,
      rejectReason: null,
    });
    expect(e.skills).toEqual(expect.arrayContaining(["Go", "PostgreSQL"]));
    expect(e.slug).toMatch(/^backend-engineer-sde-1-razorpay-[a-z0-9]+$/);
  });
});

describe("experience: more year formats", () => {
  it("reads ranges without the word 'experience'", () => {
    expect(yearsFromText("Qualifications B.E. Additional Information 7-12 Years")).toEqual({ min: 7, max: 12 });
    expect(yearsFromText("Additional Information 07 - 10 years")).toEqual({ min: 7, max: 10 });
  });
  it("reads 'N+ years doing X' and 'N or more years'", () => {
    expect(yearsFromText("You may be a good fit if you have 8+ years designing networks")).toEqual({ min: 8, max: null });
    expect(yearsFromText("• 4 or more years’ experience with Python")).toEqual({ min: 4, max: null });
    expect(yearsFromText("3–6 years in frontend engineering")).toEqual({ min: 3, max: 6 });
  });
  it("ignores non-experience years", () => {
    expect(yearsFromText("Teams meet two to four times yearly in person")).toBeNull();
    expect(yearsFromText("We are a 12 years old company")).toBeNull();
    expect(yearsFromText("Promotion to a closing role in 2 years or less")).toBeNull();
  });
});

describe("experience: senior titles", () => {
  it("never tags a Senior role as fresher because of a stray number", () => {
    const r = parseExperience("Senior Pre-Sales Solutions Engineer", "Customers with 0+ open tickets… Experience: 0+ years with our API is a plus");
    expect(r.fresherFriendly).toBe(false);
    expect(r.min).toBeGreaterThanOrEqual(5);
  });
});
