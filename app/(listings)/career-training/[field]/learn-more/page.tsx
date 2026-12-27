import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TradeDetails } from "@/components/trade-details";
import { repository } from "@/lib/data/repository";
import { buildSearchIndex } from "@/lib/data/search-index";
import { wagesFor } from "@/lib/wages";
import { fieldParams, findField } from "../find-field";

// Serve only finished pages, so an unknown address is a real 404 on first visit.
export const ensureStatic = "navigation";

export const generateStaticParams = fieldParams;

export async function generateMetadata({
  params,
}: PageProps<"/career-training/[field]/learn-more">): Promise<Metadata> {
  const field = await findField((await params).field);
  if (!field) return { title: "Career field not found" };
  return {
    title: `${field.name}: pay and how to start in New Jersey`,
    description: `${field.work} See the pay, the education it takes and how to start.`,
  };
}

export default async function LearnMorePage({
  params,
}: PageProps<"/career-training/[field]/learn-more">) {
  const key = (await params).field;
  const field = await findField(key);
  if (!field) notFound();

  const occupations = await repository.getOccupations();
  const programs = await buildSearchIndex(repository);
  return (
    <TradeDetails
      tradeKey={key}
      trade={field}
      wages={wagesFor(field, occupations)}
      wageYear={occupations.year}
      educationSource={{ url: occupations.educationSourceUrl, year: occupations.educationYear }}
      license={(await repository.getLicenses())[key]}
      programs={programs.filter((p) => p.trades.some((t) => t.key === key))}
      today={repository.today}
    />
  );
}
