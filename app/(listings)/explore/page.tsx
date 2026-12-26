import type { Metadata } from "next";
import { ProgramCard } from "@/components/program-card";
import { repository } from "@/lib/data/repository";

export const metadata: Metadata = {
  title: "Explore programs",
  description:
    "Pre-college programs, trade schools and apprenticeships in New Jersey.",
};

export default async function ExplorePage() {
  const programs = await repository.listPrograms();
  // Programs you can still apply to come first.
  const sorted = [
    ...programs.filter((program) => program.status !== "closed"),
    ...programs.filter((program) => program.status === "closed"),
  ];
  const cards = await Promise.all(
    sorted.map(async (program) => ({
      program,
      provider: await repository.getProvider(program.providerSlug),
    })),
  );

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Explore programs</h1>
      <p className="mt-2 text-lg">
        Find your next step after high school in New Jersey.
      </p>
      {cards.length === 0 ? (
        <p className="mt-8">
          No programs yet. We&apos;re checking our first ones now, so please come
          back soon.
        </p>
      ) : (
        <ul className="mt-6 space-y-4">
          {cards.map(({ program, provider }) => (
            <li key={program.slug}>
              <ProgramCard
                program={program}
                providerName={provider?.name ?? null}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
