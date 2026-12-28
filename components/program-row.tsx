import Link from "next/link";
import { cardLinkClass } from "@/components/ui/card";
import { CLOSED_NOW } from "@/lib/format";
import type { ProgramSummary } from "@/lib/search";

/**
 * One program in the list on Explore, in four lines at most (owner's decision).
 * The panel or the program's page has the rest.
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
  const { slug, title, provider, price, who, location, keyFact, starts } = program;
  // Most programs meet in person, so the row only mentions the ones that are online.
  const place = location.replace(/ · In person$/, "").replace(/ · Online and in person$/, " + online");
  return (
    <article
      className={`relative border-b border-l-4 border-b-line py-4 pr-3 pl-3 transition-colors hover:bg-sunken lg:pl-4 ${chosen ? "border-l-primary bg-sunken" : "border-l-transparent"}`}
    >
      <p className="flex gap-1.5 text-sm">
        {provider && <span className="truncate">{provider}</span>}
        <span className="shrink-0 text-muted">
          {provider && "· "}
          {place}
        </span>
      </p>
      <h2 className="truncate leading-snug font-semibold">
        <Link
          href={`/programs/${slug}`}
          onClick={onChoose}
          aria-current={chosen ? "true" : undefined}
          className={cardLinkClass}
        >
          {title}
        </Link>
      </h2>
      <p className="mt-0.5 truncate text-sm">
        <span className="font-medium">{price ?? "Cost not confirmed"}</span>
        {" · "}
        <span className={keyFact !== null && keyFact !== CLOSED_NOW ? "font-medium" : "text-muted"}>
          {keyFact ?? starts ?? "Deadline not confirmed"}
        </span>
      </p>
      <p className="mt-0.5 truncate text-sm text-muted">{who ?? "Age and school rules not confirmed"}</p>
    </article>
  );
}
