import type { ProgramFile } from "@/components/program-panel";
import { repository } from "@/lib/data/repository";
import { workingPapersRule } from "@/lib/data/working-papers";

export async function generateStaticParams() {
  const programs = await repository.listPrograms();
  return programs.length > 0 ? programs.map(({ slug }) => ({ slug })) : [{ slug: "_none" }];
}

/** One program, for the panel beside the list on Explore. Made during the build. */
export async function GET(_request: Request, { params }: RouteContext<"/programs/[slug]/details.json">) {
  const program = await repository.getProgram((await params).slug);
  if (!program) return new Response("Not found", { status: 404 });
  const provider = await repository.getProvider(program.providerSlug);
  // Sources are never shown, so they aren't sent either.
  const file: ProgramFile = {
    program: { ...program, sources: [] },
    workingPapersRule: program.job && (await workingPapersRule(repository)),
    provider: provider && { ...provider, sources: [] },
  };
  return Response.json(file);
}
