import type { Metadata } from "next";
import { Landing } from "@/components/Landing";
import { parseParams } from "@/lib/queries";

export const metadata: Metadata = {
  title: "Remote jobs open to India",
  description: "Remote tech and semi-tech jobs open to candidates in India, from startups, product companies and global employers' official careers pages.",
  alternates: { canonical: "/remote" },
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Remote({ searchParams }: Props) {
  return (
    <Landing
      eyebrow="Remote · Work from anywhere in India"
      title="Remote jobs you can actually apply to"
      highlight="actually apply to"
      intro="Work-from-anywhere and remote-in-India roles. We only list remote jobs whose location includes India, APAC or worldwide, so you can actually apply."
      params={parseParams(await searchParams)}
      fixed={{ remote: true }}
      basePath="/remote"
      telegramStart="remote"
    />
  );
}
