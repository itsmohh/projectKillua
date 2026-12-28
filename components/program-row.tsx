import Link from "next/link";
import { cardLinkClass } from "@/components/ui/card";
import type { ProgramSummary } from "@/lib/search";

/**
 * One program in the list on Explore, in four short lines at most (owner's decision).
 * The panel or the program's page has the rest, including what we couldn't confirm.
 */
export function ProgramRow({
  program,
  chosen = false,
  onChoose,
}: {
  program: ProgramSummary;
  /** It's the one open in the panel. */
  chosen?: boolean;
  /** Opens it in the panel. Without this, the link opens the program's page. */
  onChoose?: (event: React.MouseEvent<HTMLAnchorElement>) => void;
}) {
  const { slug, provider, price, location, keyFact, starts } = program;
  // The line above already names the provider.
  const title = provider ? program.title.replace(`, ${provider}`, "") : program.title;
  // Most programs meet in person, so the row only mentions the ones that are online.
  const place = location.replace(/ · In person$/, "").replace(/ · Online and in person$/, " + online");
  const date = keyFact ?? starts;
  return (
    <article
      className={`relative space-y-1.5 border-b border-line py-6 transition-colors lg:border-l-4 lg:px-6 lg:hover:bg-sunken ${chosen ? "bg-sunken lg:border-l-primary" : "lg:border-l-transparent"}`}
    >
      {provider && <p className="truncate text-sm">{provider}</p>}
      <h2 className="truncate text-lg leading-snug font-medium">
        <Link
          href={`/programs/${slug}`}
          onClick={onChoose}
          aria-current={chosen ? "true" : undefined}
          className={cardLinkClass}
        >
          {title}
        </Link>
      </h2>
      <p className="truncate">
        {price ?? "Cost not confirmed"}
        {date && ` · ${date}`}
      </p>
      <p className="truncate text-sm text-muted">{place}</p>
    </article>
  );
}
