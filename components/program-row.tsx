import { CalendarDays } from "lucide-react";
import Link from "next/link";
import { cardLinkClass } from "@/components/ui/card";
import { CLOSED_NOW, formatKind } from "@/lib/format";
import type { ProgramSummary } from "@/lib/search";
import { VerifiedBadge } from "./verified-badge";

/** One program in the list on Explore: a card's facts, in less space. */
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
  const { slug, title, provider, price, priceNote, who, location, keyFact, starts, verified } = program;
  const dates = keyFact ?? starts;
  return (
    <article
      className={`relative border-b border-l-4 border-b-line py-4 pr-3 pl-3 transition-colors hover:bg-sunken lg:pl-4 ${chosen ? "border-l-primary bg-sunken" : "border-l-transparent"}`}
    >
      {provider && <p className="text-sm">{provider}</p>}
      <h2 className="text-lg leading-snug font-semibold">
        <Link
          href={`/programs/${slug}`}
          onClick={onChoose}
          aria-current={chosen ? "true" : undefined}
          className={cardLinkClass}
        >
          {title}
        </Link>
      </h2>
      <p className="mt-1">
        <span className="font-medium">{price ?? "Cost not confirmed"}</span>
        <span className="text-muted"> · {formatKind(program)}</span>
      </p>
      {priceNote && <p className="text-sm text-muted">{priceNote}</p>}
      <p className="mt-1 text-sm">{who ?? <span className="text-muted">Age and school rules not confirmed</span>}</p>
      <p className="mt-1 text-sm text-muted">{location}</p>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm">
        <p
          className={`flex items-center gap-1.5 ${keyFact !== null && keyFact !== CLOSED_NOW ? "font-semibold" : "text-muted"}`}
        >
          <CalendarDays aria-hidden="true" className="size-4 shrink-0" />
          {dates ?? "Deadline not confirmed"}
        </p>
        {verified && <VerifiedBadge verified={verified} small />}
      </div>
    </article>
  );
}
