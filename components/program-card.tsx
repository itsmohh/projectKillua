import Link from "next/link";
import { CATEGORIES } from "@/lib/format";
import type { ProgramSummary } from "@/lib/search";
import { VerifiedBadge } from "./verified-badge";

export function ProgramCard({
  program,
  heading: Heading = "h2",
}: {
  program: ProgramSummary;
  heading?: "h2" | "h3";
}) {
  return (
    <article className="relative rounded-xl border border-zinc-300 p-4 focus-within:border-blue-700 hover:border-blue-700 dark:border-zinc-700 dark:focus-within:border-blue-400 dark:hover:border-blue-400">
      <p className="font-semibold">{program.costLabel}</p>
      <Heading className="mt-1 text-lg font-semibold">
        {/* The link covers the whole card, so it's easy to tap. */}
        <Link
          href={`/programs/${program.slug}`}
          className="after:absolute after:inset-0 after:rounded-xl"
        >
          {program.title}
        </Link>
      </Heading>
      {program.provider && <p>{program.provider}</p>}
      <p className="mt-2">{program.summary}</p>
      <ul className="mt-3 space-y-1 text-sm text-zinc-700 dark:text-zinc-300">
        {program.category && <li>{CATEGORIES[program.category].label}</li>}
        <li>{program.location}</li>
        <li>Ages: {program.ages}</li>
        <li>{program.timing}</li>
      </ul>
      {program.verified && (
        <p className="mt-3">
          <VerifiedBadge verified={program.verified} />
        </p>
      )}
    </article>
  );
}
