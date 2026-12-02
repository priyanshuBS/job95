import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CITIES } from "@job95/core";
import { Landing } from "@/components/Landing";
import { parseParams } from "@/lib/queries";

type Props = { params: Promise<{ city: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

const NAMES: Record<string, string> = { ...CITIES, ncr: "Delhi NCR" };
const TG: Record<string, string> = { bengaluru: "blr", hyderabad: "hyd", ncr: "ncr", delhi: "ncr", gurugram: "gurugram", noida: "noida" };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { city } = await params;
  const name = NAMES[city];
  if (!name) return { title: "City not found" };
  return {
    title: `Tech jobs in ${name}, fresh openings updated daily`,
    description: `New tech and semi-tech jobs in ${name} from startups, product companies and MNCs, pulled from official careers pages several times a day.`,
    alternates: { canonical: `/city/${city}` },
  };
}

export default async function CityPage({ params, searchParams }: Props) {
  const { city } = await params;
  const name = NAMES[city];
  if (!name) notFound();
  return (
    <Landing
      eyebrow={`City · ${name}`}
      title={`Fresh jobs in ${name}`}
      highlight={name}
      intro={`Fresh openings in ${name} from companies' own hiring systems, so you can apply before the rush.`}
      params={parseParams(await searchParams)}
      fixed={{ city }}
      basePath={`/city/${city}`}
      telegramStart={TG[city] ?? city}
    />
  );
}
