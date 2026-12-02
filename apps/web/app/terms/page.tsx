import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of use",
  alternates: { canonical: "/terms" },
};

export default function Terms() {
  return (
    <div className="mx-auto max-w-3xl space-y-5 py-4 leading-7">
      <h1 className="text-3xl font-extrabold">Terms of use</h1>
      <p className="muted text-sm">Last updated: December 2026</p>
      <ul className="list-disc space-y-2 pl-6">
        <li>Job95 is a free job discovery service. Listings come automatically from employers&apos; own careers pages and hiring systems.</li>
        <li>We do our best to keep listings accurate and fresh, but we don&apos;t guarantee that a job is still open, or that its details (salary, experience, location) are complete. Always check the employer&apos;s official page before applying.</li>
        <li>Job95 is not the employer and is not involved in hiring decisions. Applications go directly to the employer.</li>
        <li>Genuine employers never ask candidates to pay. If anyone asks you for a fee, deposit or &quot;registration charge&quot;, it is a scam. Please report it to us.</li>
        <li>Company names and logos belong to their owners and are shown only to identify the employer.</li>
        <li>Don&apos;t abuse the service (for example, automated bulk requests to our API or bot).</li>
      </ul>
    </div>
  );
}
