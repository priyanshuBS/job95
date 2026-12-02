import { describe, expect, it } from "vitest";
import { channelScore, escapeHtml, formatJobPost, freshnessDate, parseDeepLink, timeAgo, type JobCard } from "./telegram";

const now = new Date("2026-12-03T10:00:00Z");
const job = (o: Partial<JobCard> = {}): JobCard => ({
  id: 1, slug: "backend-engineer-razorpay-abc", title: "Backend Engineer (SDE-1)", companyName: "Razorpay",
  companyType: "product", isYc: false, isHot: false, cityNormalized: ["bengaluru"], isRemote: false,
  experienceMin: 0, experienceMax: 2, experienceBand: "0-2", isFresherFriendly: true, roleCategory: "tech",
  salaryMinInr: 1_800_000, salaryMaxInr: 2_500_000, firstSeenAt: new Date("2026-12-03T08:00:00Z"), postedAt: null,
  applyUrl: "https://jobs.lever.co/razorpay/1", ...o,
});

describe("telegram formatting", () => {
  it("matches the spec layout", () => {
    expect(formatJobPost(job(), now)).toBe(
      "🟢 New • 2h ago • Fresher-friendly\n<b>Backend Engineer (SDE-1)</b> — Razorpay\n📍 Bengaluru • 🎓 0–2 yrs • 🏷 Product • 💰 ₹18–25 LPA",
    );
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
    const t = formatJobPost(job({ cityNormalized: [], isRemote: true, isYc: true, isHot: true }), now);
    expect(t).toContain("📍 Remote (India)");
    expect(t).toContain("YC • Funded");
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
    expect(parseDeepLink("fresher_blr")).toEqual({ experience_bands: ["fresher", "0-2"], cities: ["bengaluru"] });
    expect(parseDeepLink("backend_ncr_remote")).toEqual({ role_families: ["backend"], cities: ["delhi", "gurugram", "noida"], remote_ok: true });
    expect(parseDeepLink("garbage")).toBeNull();
    expect(parseDeepLink(undefined)).toBeNull();
  });
});
