import Link from "next/link";
import { cardLinkClass } from "@/components/ui/card";
import { ApplicationStatus } from "./application-status";
import { CLOSED_NOW } from "@/lib/format";
import type { ProgramSummary } from "@/lib/search";

/**
 * One program in the list on Explore, in four short lines at most (owner's decision).
 * The panel or the program's page has the rest, including what we couldn't confirm.
 */
export function ProgramRow({
  program,
  chosen = false,
  onChoose,
  heading: Heading = "h2",
}: {
  program: ProgramSummary;
  /** It's the one open in the panel. */
  chosen?: boolean;
  /** Opens it in the panel. Without this, the link opens the program's page. */
  onChoose?: (event: React.MouseEvent<HTMLAnchorElement>) => void;
  /** "h3" under a heading of its own. */
  heading?: "h2" | "h3";
}) {
  const { slug, provider, price, location, keyFact, starts, who, applications } = program;
  // The line above already names the provider.
  const title = provider ? program.title.replace(`, ${provider}`, "") : program.title;
  // Most programs meet in person, so the row only mentions the ones that are online.
  const place = location.replace(/ · In person$/, "").replace(/ · Online and in person$/, " + online");
  // "Closed right now" already says it.
  const date = applications === CLOSED_NOW ? null : (keyFact ?? starts ?? "Deadline not confirmed");
  // Ages or grades come first, and there's only room for one fact.
  const ages = who?.split(" · ")[0] ?? "Ages not confirmed";
  return (
    <article
      className={`relative space-y-1.5 border-b border-line py-6 transition-colors lg:border-l-4 lg:px-6 lg:hover:bg-sunken ${chosen ? "bg-sunken lg:border-l-primary" : "lg:border-l-transparent"}`}
    >
      <p className="flex justify-between gap-3 text-sm">
        <span className="truncate text-muted">{provider}</span>
        <ApplicationStatus program={program} />
      </p>
      <Heading className="truncate text-lg leading-snug font-medium">
        <Link
          href={`/programs/${slug}`}
          onClick={onChoose}
          aria-current={chosen ? "true" : undefined}
          className={cardLinkClass}
        >
          {title}
        </Link>
      </Heading>
      <p className="truncate">
        {price ?? "Cost not confirmed"}
        {date && ` · ${date}`}
      </p>
      <p className="truncate text-sm">
        {place} · {ages}
      </p>
    </article>
  );
}
