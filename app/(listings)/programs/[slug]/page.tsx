import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProgramDetails } from "@/components/program-details";
import { repository } from "@/lib/data/repository";
import { workingPapersRule } from "@/lib/data/working-papers";
import { buildSearchIndex } from "@/lib/data/search-index";
import { similarPrograms } from "@/lib/search";

// Serve only finished pages, so an unknown address is a real 404 on first visit.
export const ensureStatic = "navigation";

// With Cache Components, a build fails if there are no pages to generate. Until
// there are real programs, this stands in and shows "not found". The underscore
// means it can never match a real slug.
const NO_PROGRAMS = [{ slug: "_none" }];

export async function generateStaticParams() {
  const programs = await repository.listPrograms();
  return programs.length > 0
    ? programs.map(({ slug }) => ({ slug }))
    : NO_PROGRAMS;
}

export async function generateMetadata({
  params,
}: PageProps<"/programs/[slug]">): Promise<Metadata> {
  const program = await repository.getProgram((await params).slug);
  if (!program) return { title: "Program not found" };
  return { title: program.title, description: program.summary };
}

export default async function ProgramPage({
  params,
}: PageProps<"/programs/[slug]">) {
  const program = await repository.getProgram((await params).slug);
  if (!program) notFound();

  const provider = await repository.getProvider(program.providerSlug);
  return (
    <ProgramDetails
      program={program}
      provider={provider}
      similar={similarPrograms(await buildSearchIndex(repository), program.slug)}
      workingPapersRule={await workingPapersRule(repository)}
      today={repository.today}
    />
  );
}
