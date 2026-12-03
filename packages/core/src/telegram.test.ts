import { describe, expect, it } from "vitest";
import { channelScore, escapeHtml, formatJobPost, freshnessDate, jobHashtags, parseDeepLink, timeAgo, type JobCard } from "./telegram";

const now = new Date("2026-12-03T10:00:00Z");
const job = (o: Partial<JobCard> = {}): JobCard => ({
  id: 1, slug: "backend-engineer-razorpay-abc", title: "Backend Engineer (SDE-1)", companyName: "Razorpay",
  companyType: "product", isYc: false, isHot: false, cityNormalized: ["bengaluru"], isRemote: false,
  experienceMin: 0, experienceMax: 2, experienceBand: "0-2", isFresherFriendly: true, roleCategory: "tech",
  salaryMinInr: 1_800_000, salaryMaxInr: 2_500_000, firstSeenAt: new Date("2026-12-03T08:00:00Z"), postedAt: null,
  applyUrl: "https://jobs.lever.co/razorpay/1", ...o,
});

describe("telegram formatting", () => {
  it("renders the rich post layout", () => {
    const post = formatJobPost(
      job({
        workplaceType: "hybrid",
        employmentType: "FULL_TIME",
        roleFamily: "backend",
        skills: ["Go", "PostgreSQL", "Kafka", "AWS", "Redis"],
        snippet: "Build payment APIs used by millions of merchants.",
        isHot: true,
        requirements: ["1+ years building backend services in Go or Java", "Comfort with SQL & queues"],
      }),
      now,
    );
    expect(post).toBe(
      [
        "🟢 <b>NEW</b> · 2h ago  ·  🔥 Recently funded",
        "",
        "💼 <b>Backend Engineer (SDE-1)</b>",
        "🏢 <b>Razorpay</b> · Product company",
        "",
        "📍 Bengaluru · Hybrid",
        "🎓 0–2 yrs · Fresher-friendly",
        "💰 ₹18–25 LPA",
        "🕒 Full-time",
        "🛠 Go · PostgreSQL · Kafka · AWS · Redis",
        "",
        "<blockquote expandable>📝 <b>About the role</b>\nBuild payment APIs used by millions of merchants.\n\n✅ <b>You should have</b>\n• 1+ years building backend services in Go or Java\n• Comfort with SQL &amp; queues</blockquote>",
        "",
        "#backend #fresher #bengaluru #razorpay",
      ].join("\n"),
    );
  });
  it("pulls 'you should have' points from a requirements list", async () => {
    const { jobRequirements } = await import("./snippet");
    const desc = "About the role\nYou will build APIs.\nRequirements:\n• 2+ years of experience with React\n• Strong JavaScript and TypeScript skills\n- Good communication\nBenefits:\n• Free lunch for the whole team";
    expect(jobRequirements(desc)).toEqual(["2+ years of experience with React", "Strong JavaScript and TypeScript skills", "Good communication"]);
    expect(jobRequirements("No list here at all.")).toEqual([]);
  });
  it("keeps the minimal layout tidy when details are missing", () => {
    const post = formatJobPost(job({ salaryMinInr: null, salaryMaxInr: null, isFresherFriendly: false }), now);
    expect(post).toContain("📍 Bengaluru\n🎓 0–2 yrs");
    expect(post).not.toContain("<i>");
  });
  it("escapes HTML", () => {
    expect(escapeHtml(`R&D <Lead> "x"`)).toBe("R&amp;D &lt;Lead&gt; &quot;x&quot;");
    expect(formatJobPost(job({ title: "C++ <Dev> & Ops" }), now)).toContain("<b>C++ &lt;Dev&gt; &amp; Ops</b>");
  });
  it("never overstates freshness", () => {
    const old = new Date("2026-11-20T00:00:00Z");
    expect(freshnessDate(job({ postedAt: old }))).toEqual(old);
    expect(formatJobPost(job({ postedAt: old }), now)).toMatch(/^🕒 Posted 13d ago/);
  });
  it("shows remote and badges", () => {
    const t = formatJobPost(job({ cityNormalized: [], isRemote: true, isYc: true, isHot: true, workplaceType: "remote" }), now);
    expect(t).toContain("📍 Remote (India)\n");
    expect(t).toContain("🔥 Recently funded · YC");
  });
  it("hashtags", () => {
    expect(jobHashtags(job({ roleFamily: "swe", employmentType: "INTERN", companyName: "Pure Storage" }))).toEqual(["#sde", "#internship", "#bengaluru", "#purestorage"]);
  });
  it("time ago", () => {
    expect(timeAgo(new Date(now.getTime() - 30 * 60_000), now)).toBe("30m ago");
    expect(timeAgo(new Date(now.getTime() - 3 * 86_400_000), now)).toBe("3d ago");
  });
  it("ranks fresher + funded first", () => {
    expect(channelScore(job({ isHot: true }), now)).toBeGreaterThan(channelScore(job({ isFresherFriendly: false }), now));
  });
});

describe("deep links", () => {
  it("parses tokens", () => {
    expect(parseDeepLink("fresher_blr")).toEqual({ experience_bands: ["fresher", "0-1"], cities: ["bengaluru"] });
    expect(parseDeepLink("backend_ncr_remote")).toEqual({ role_families: ["backend"], cities: ["delhi", "gurugram", "noida"], remote_ok: true });
    expect(parseDeepLink("garbage")).toBeNull();
    expect(parseDeepLink(undefined)).toBeNull();
  });
});
