import type { Metadata } from "next";
import { Landing } from "@/components/Landing";
import { parseParams } from "@/lib/queries";

export const metadata: Metadata = {
  title: "Fresher jobs in India (0-2 years), updated every few hours",
  description: "Fresh openings for freshers, new grads and 0-2 years experience at top startups, product companies and MNCs in India, updated every day.",
  alternates: { canonical: "/freshers" },
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Freshers({ searchParams }: Props) {
  return (
    <Landing
      eyebrow="Freshers · New grads · 0–2 years"
      title="Fresher jobs in India, found early"
      highlight="found early"
      intro="New-grad, internship and 0–2 years roles at top companies. Freshers get noticed when they apply in the first few days, and Job95 shows you these roles early."
      params={parseParams(await searchParams)}
      fixed={{ exp: "fresher" }}
      basePath="/freshers"
      telegramStart="fresher"
    />
  );
}
