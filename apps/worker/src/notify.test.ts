import { describe, expect, it } from "vitest";
import { inQuietHours, istHour, lastIst9am } from "./notify";

describe("IST scheduling", () => {
  it("converts to IST hour", () => {
    expect(istHour(new Date("2026-12-03T03:30:00Z"))).toBe(9); // 09:00 IST
    expect(istHour(new Date("2026-12-03T18:30:00Z"))).toBe(0); // midnight IST
  });
  it("quiet hours are 22:00–08:00 IST", () => {
    expect(inQuietHours(new Date("2026-12-03T16:30:00Z"))).toBe(true); // 22:00 IST
    expect(inQuietHours(new Date("2026-12-03T02:29:00Z"))).toBe(true); // 07:59 IST
    expect(inQuietHours(new Date("2026-12-03T02:30:00Z"))).toBe(false); // 08:00 IST
    expect(inQuietHours(new Date("2026-12-03T08:00:00Z"))).toBe(false); // 13:30 IST
  });
  it("finds the most recent 09:00 IST", () => {
    expect(lastIst9am(new Date("2026-12-03T04:00:00Z")).toISOString()).toBe("2026-12-03T03:30:00.000Z");
    expect(lastIst9am(new Date("2026-12-03T02:00:00Z")).toISOString()).toBe("2026-12-02T03:30:00.000Z");
  });
});
