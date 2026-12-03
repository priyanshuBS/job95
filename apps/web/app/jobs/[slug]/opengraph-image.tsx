import { ImageResponse } from "next/og";
import { locationLabel } from "@job95/core";
import { getJob } from "@/lib/queries";

export const alt = "Job on Job95";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function JobOgImage({ params }: { params: Promise<{ slug: string }> }) {
  const job = await getJob((await params).slug);
  const title = job?.title ?? "Fresh job";
  const company = job?.companyName ?? "Job95";
  const loc = job ? locationLabel(job) : "India";
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#fbf7f2", color: "#2a211c" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 32, color: "#c2512c", fontWeight: 700 }}>Job95 · fresh job</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: title.length > 50 ? 56 : 72, fontWeight: 700, lineHeight: 1.1 }}>{title}</div>
          <div style={{ marginTop: 24, fontSize: 40, color: "#776860" }}>
            {company} · {loc}
          </div>
        </div>
        <div style={{ fontSize: 28, color: "#c2512c" }}>New jobs, before the rush.</div>
      </div>
    ),
    size,
  );
}
