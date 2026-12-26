import Link from "next/link";
import type { Program } from "@/lib/data/schema";
import {
  CATEGORIES,
  formatCost,
  formatLocation,
  formatTiming,
} from "@/lib/format";

export function ProgramCard({
  program,
  providerName,
}: {
  program: Program;
  providerName: string | null;
}) {
  return (
    <article className="relative rounded-xl border border-zinc-300 p-4 focus-within:border-blue-700 hover:border-blue-700 dark:border-zinc-700 dark:focus-within:border-blue-400 dark:hover:border-blue-400">
      <p className="font-semibold">
        {formatCost(program.cost.type)}
      </p>
      <h2 className="mt-1 text-lg font-semibold">
        {/* The link covers the whole card, so it's easy to tap. */}
        <Link
          href={`/programs/${program.slug}`}
          className="after:absolute after:inset-0 after:rounded-xl"
        >
          {program.title}
        </Link>
      </h2>
      {providerName && <p>{providerName}</p>}
      <p className="mt-2">{program.summary}</p>
      <ul className="mt-3 space-y-1 text-sm text-zinc-700 dark:text-zinc-300">
        {program.category && <li>{CATEGORIES[program.category].label}</li>}
        <li>{formatLocation(program.location)}</li>
        <li>{formatTiming(program)}</li>
      </ul>
    </article>
  );
}
