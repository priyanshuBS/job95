import type { Metadata } from "next";
import { SavedList } from "@/components/SavedList";

export const metadata: Metadata = {
  title: "Saved jobs",
  robots: { index: false, follow: false },
};

export default function SavedPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 pt-10 sm:px-6">
      <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Saved jobs</h1>
      <p className="mt-2 text-muted">Jobs you bookmarked on this device. Apply before they close.</p>
      <div className="mt-8">
        <SavedList />
      </div>
    </div>
  );
}
