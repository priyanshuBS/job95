import { ImageResponse } from "next/og";

export const alt = "Job95: new jobs, before the rush.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "#1f1b4d", color: "#ffffff" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
          <div style={{ width: 88, height: 88, borderRadius: 22, background: "#2b2668", color: "#f28c18", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 44, fontWeight: 800 }}>95</div>
          <div style={{ fontSize: 60, fontWeight: 800 }}>Job95</div>
        </div>
        <div style={{ marginTop: 50, fontSize: 84, fontWeight: 800, lineHeight: 1.05, display: "flex", flexWrap: "wrap" }}>
          New jobs,&nbsp;<span style={{ color: "#f28c18" }}>before the rush.</span>
        </div>
        <div style={{ marginTop: 26, fontSize: 32, color: "#c9c6ea" }}>Fresh tech jobs in India, straight from employers&apos; career pages.</div>
      </div>
    ),
    size,
  );
}
