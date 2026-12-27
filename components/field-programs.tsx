import Link from "next/link";
import { PageTitle } from "@/components/ui/section";
import { buttonClass, linkClass } from "@/components/ui/styles";
import type { Trades } from "@/lib/data/reference";
import type { ProgramSummary } from "@/lib/search";
import { ProgramCard } from "./program-card";

/** A career field's programs. Pay, licenses and ways to start are on its
    "Learn more" page: see trade-details.tsx. */
export function FieldPrograms({
  fieldKey,
  field,
  programs,
}: {
  fieldKey: string;
  field: Trades[string];
  programs: ProgramSummary[];
}) {
  const count = programs.length;
  return (
    <article data-wide>
      <p className="mb-3">
        <Link href="/career-training" className={`${linkClass} inline-block py-1`}>
          All career training
        </Link>
      </p>
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <div className="max-w-3xl">
          <PageTitle>{field.name}</PageTitle>
          <p className="mt-3 text-lg">{field.work}</p>
        </div>
        <Link href={`/career-training/${fieldKey}/learn-more`} className={buttonClass("secondary")}>
          Learn more<span className="sr-only"> about {field.name}</span>
        </Link>
      </div>

      <section aria-labelledby="programs" className="mt-8 border-t border-line pt-6">
        <h2 id="programs" className="text-muted">
          {count === 0
            ? "No programs are listed for this field yet."
            : `${count} ${count === 1 ? "program" : "programs"}`}
        </h2>
        <ul className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {programs.map((program) => (
            <li key={program.slug}>
              <ProgramCard program={program} heading="h3" />
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}
