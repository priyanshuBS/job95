import { ImageResponse } from "next/og";

export const alt = "Job95 — New jobs, before the rush.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "#0b1120", color: "white" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <div style={{ width: 96, height: 96, borderRadius: 20, background: "#059669", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 48, fontWeight: 800 }}>
            95
          </div>
          <div style={{ fontSize: 64, fontWeight: 800 }}>Job95</div>
        </div>
        <div style={{ marginTop: 48, fontSize: 72, fontWeight: 800, lineHeight: 1.1 }}>New jobs, before the rush.</div>
        <div style={{ marginTop: 24, fontSize: 32, color: "#94a3b8" }}>Fresh tech jobs in India, straight from employers&apos; hiring systems.</div>
      </div>
    ),
    size,
  );
}
