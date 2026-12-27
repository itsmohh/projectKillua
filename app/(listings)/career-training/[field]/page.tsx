import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FieldPrograms } from "@/components/field-programs";
import { repository } from "@/lib/data/repository";
import { buildSearchIndex } from "@/lib/data/search-index";
import { DEFAULT_SORT, sortPrograms } from "@/lib/search";
import { fieldParams, findField } from "./find-field";

// Serve only finished pages, so an unknown address is a real 404 on first visit.
export const ensureStatic = "navigation";

export const generateStaticParams = fieldParams;

export async function generateMetadata({
  params,
}: PageProps<"/career-training/[field]">): Promise<Metadata> {
  const field = await findField((await params).field);
  if (!field) return { title: "Career field not found" };
  return {
    title: `${field.name} programs in New Jersey`,
    description: `${field.work} Compare programs in New Jersey.`,
  };
}

export default async function FieldPage({ params }: PageProps<"/career-training/[field]">) {
  const key = (await params).field;
  const field = await findField(key);
  if (!field) notFound();

  const programs = await buildSearchIndex(repository);
  return (
    <FieldPrograms
      fieldKey={key}
      field={field}
      programs={sortPrograms(
        programs.filter((p) => p.trades.some((t) => t.key === key)),
        DEFAULT_SORT,
        repository.today,
      )}
    />
  );
}
