import { CalendarDays, MapPin, UserRound, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { CLOSED_NOW, formatKind } from "@/lib/format";
import type { ProgramSummary } from "@/lib/search";
import { ApplicationStatus } from "./application-status";
import { Card, cardLinkClass } from "./ui/card";
import { VerifiedBadge } from "./verified-badge";

/**
 * Answers what people ask first, in the same order on every card: what is it,
 * what does it cost, can I join, where, and by when. It says so when we don't know.
 */
export function ProgramCard({
  program,
  heading: Heading = "h2",
}: {
  program: ProgramSummary;
  heading?: "h2" | "h3";
}) {
  const { price, priceNote, applications, keyFact, starts, who, verified, location, provider, summary } = program;
  const kind = formatKind(program);
  return (
    <Card as="article" tappable className="flex h-full flex-col sm:p-6">
      <div className="flex justify-between gap-3">
        <p className="text-sm text-muted">{kind}</p>
        <ApplicationStatus program={program} />
      </div>
      <Heading className="mt-1 text-xl leading-snug font-semibold">
        {/* The link covers the whole card, so it's easy to tap. */}
        <Link href={`/programs/${program.slug}`} className={cardLinkClass}>
          {program.title}
        </Link>
      </Heading>
      {provider && <p className="mt-1 text-sm text-muted">{provider}</p>}
      {summary && <p className="mt-3 line-clamp-2 text-sm">{summary}</p>}
      <div className="mt-auto pt-5">
        <p className="text-lg font-semibold">{price ?? "Cost not confirmed"}</p>
        {priceNote && <p className="text-sm text-muted">{priceNote}</p>}
        <ul className="mt-3 space-y-1.5 text-sm">
          <Row icon={UserRound} label="Who can apply" text={who} unknown="Age and school rules not confirmed" />
          <Row icon={MapPin} label="Where" text={location} />
          <Row
            icon={CalendarDays}
            label="Dates"
            text={keyFact ?? starts}
            unknown="Deadline not confirmed"
            strong={keyFact !== null && applications !== CLOSED_NOW}
          />
        </ul>
        {verified && (
          <p className="mt-4 border-t border-line pt-3">
            <VerifiedBadge verified={verified} small />
          </p>
        )}
      </div>
    </Card>
  );
}

function Row({
  icon: Icon,
  label,
  text,
  unknown,
  strong = false,
}: {
  icon: LucideIcon;
  /** Read aloud in place of the icon. */
  label: string;
  text: string | null;
  unknown?: string;
  strong?: boolean;
}) {
  return (
    <li className={`flex gap-2 ${text === null ? "text-muted" : ""} ${strong ? "font-semibold" : ""}`}>
      <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted" />
      <span>
        <span className="sr-only">{label}: </span>
        {text ?? unknown}
      </span>
    </li>
  );
}
