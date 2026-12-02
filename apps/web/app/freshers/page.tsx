import type { Metadata } from "next";
import { Landing } from "@/components/Landing";
import { parseParams } from "@/lib/queries";

export const metadata: Metadata = {
  title: "Fresher jobs in India (0-2 years), updated every few hours",
  description: "Fresh openings for freshers, new grads and 0-2 years experience at startups, product companies and MNCs in India, straight from official careers pages.",
  alternates: { canonical: "/freshers" },
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Freshers({ searchParams }: Props) {
  return (
    <Landing
      eyebrow="Freshers · New grads · 0–2 years"
      title="Fresher jobs in India, found early"
      highlight="found early"
      intro="New-grad, intern-to-hire and 0-2 years roles from companies' own hiring systems. Freshers get hired fastest when they apply in the first few days. Job95 finds these jobs within hours."
      params={parseParams(await searchParams)}
      fixed={{ exp: "fresher" }}
      basePath="/freshers"
      telegramStart="fresher"
    />
  );
}
