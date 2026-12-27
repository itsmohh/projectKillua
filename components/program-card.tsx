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
  const { category, price, priceNote, keyFact, verified } = program;
  return (
    <Card as="article" tappable className="flex h-full flex-col">
      {category && <p className="text-sm text-muted">{CATEGORIES[category].label}</p>}
      <Heading className="mt-0.5 text-lg leading-snug font-semibold">
        {/* The link covers the whole card, so it's easy to tap. */}
        <Link href={`/programs/${program.slug}`} className={cardLinkClass}>
          {program.title}
        </Link>
      </Heading>
      {program.provider && <p className="mt-0.5 leading-snug">{program.provider}</p>}
      <div className="mt-auto pt-4">
        {price && <p className="font-semibold">{priceNote ? `${price}.` : price}</p>}
        {priceNote && <p className="mb-2 text-sm">{priceNote}</p>}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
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
