import { CalendarDays } from "lucide-react";
import Link from "next/link";
import { CATEGORIES } from "@/lib/format";
import type { ProgramSummary } from "@/lib/search";
import { Card, cardLinkClass } from "./ui/card";
import { VerifiedBadge } from "./verified-badge";

/** Facts we don't know are left out here. The program's page says what's missing. */
export function ProgramCard({
  program,
  heading: Heading = "h2",
}: {
  program: ProgramSummary;
  heading?: "h2" | "h3";
}) {
  const { category, price, priceNote, keyFact, verified, location, provider } = program;
  return (
    <Card as="article" tappable className="flex h-full flex-col sm:p-6">
      {provider && <p className="text-sm">{provider}</p>}
      <Heading className="mt-1 text-xl leading-snug font-medium">
        {/* The link covers the whole card, so it's easy to tap. */}
        <Link href={`/programs/${program.slug}`} className={cardLinkClass}>
          {program.title}
        </Link>
      </Heading>
      <div className="mt-auto pt-6">
        {price && <p className="font-semibold">{priceNote ? `${price}.` : price}</p>}
        {priceNote && <p className="text-sm">{priceNote}</p>}
        <p className="mt-1 text-sm text-muted">
          {[category && CATEGORIES[category].label, location].filter(Boolean).join(" · ")}
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t border-line pt-3 text-sm">
          {keyFact && (
            <p className="flex items-center gap-1.5 font-medium">
              <CalendarDays aria-hidden="true" className="size-4 shrink-0" />
              {keyFact}
            </p>
          )}
          {verified && <VerifiedBadge verified={verified} small />}
        </div>
      </div>
    </Card>
  );
}
