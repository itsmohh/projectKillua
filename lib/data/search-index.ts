import { summarize, type ProgramSummary } from "../search";
import type { Repository } from "./repository";

/** Every public program in list order: ones you can still apply to come first. */
export async function buildSearchIndex(
  repository: Repository,
): Promise<ProgramSummary[]> {
  const programs = await repository.listPrograms();
  const trades = await repository.getTrades();
  const sorted = [
    ...programs.filter((program) => program.status !== "closed"),
    ...programs.filter((program) => program.status === "closed"),
  ];
  return Promise.all(
    sorted.map(async (program) =>
      summarize(
        program,
        await repository.getProvider(program.providerSlug),
        trades,
        repository.today,
      ),
    ),
  );
}
