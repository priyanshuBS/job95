import { ImageResponse } from "next/og";

export const alt = "Job95 — New jobs, before the rush.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "#111318", color: "#f6f4ee" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <div style={{ width: 96, height: 96, borderRadius: 20, background: "#c8f04a", color: "#1a2400", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 48, fontWeight: 800 }}>
            95
          </div>
          <div style={{ fontSize: 64, fontWeight: 800 }}>Job95</div>
        </div>
        <div style={{ marginTop: 48, fontSize: 80, fontWeight: 800, lineHeight: 1.05, display: "flex" }}>New jobs, before the&nbsp;<span style={{ color: "#c8f04a" }}>rush.</span></div>
        <div style={{ marginTop: 24, fontSize: 32, color: "#9ba1ab" }}>Fresh tech jobs in India, straight from employers&apos; hiring systems.</div>
      </div>
    ),
    size,
  );
}
