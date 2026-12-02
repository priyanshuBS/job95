import { describe, expect, it } from "vitest";
import { applyToggle, renderStep } from "./bot";
import { filtersSummary } from "./filters";

describe("setup flow", () => {
  it("toggles values on and off", () => {
    let f = applyToggle("exp", "fresher", {});
    expect(f.experience_bands).toEqual(["fresher"]);
    f = applyToggle("exp", "fresher", f);
    expect(f.experience_bands).toEqual([]);
  });
  it("expands Delhi NCR and remote", () => {
    let f = applyToggle("city", "ncr", {});
    expect(f.cities).toEqual(["delhi", "gurugram", "noida"]);
    f = applyToggle("city", "remote", f);
    expect(f.remote_ok).toBe(true);
    f = applyToggle("city", "ncr", f);
    expect(f.cities).toEqual([]);
  });
  it("marks selected options with ✅ and keeps callback data short", () => {
    const { keyboard } = renderStep("city", { cities: ["bengaluru"] });
    const buttons = keyboard.inline_keyboard.flat();
    expect(buttons.find((b) => "callback_data" in b && b.callback_data === "tg:city:bengaluru")?.text).toBe("✅ Bengaluru");
    for (const b of buttons) if ("callback_data" in b) expect(Buffer.byteLength(b.callback_data)).toBeLessThanOrEqual(64);
  });
  it("summarises filters", () => {
    const s = filtersSummary({ experience_bands: ["fresher"], cities: ["delhi", "gurugram", "noida"], remote_ok: true }, "daily");
    expect(s).toContain("Experience:</b> Fresher");
    expect(s).toContain("Cities:</b> Delhi NCR + Remote");
    expect(s).toContain("Daily digest");
  });
});
