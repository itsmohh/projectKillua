import Link from "next/link";
import { CATEGORIES } from "@/lib/format";
import type { ProgramSummary } from "@/lib/search";
import { Card, cardLinkClass } from "./ui/card";
import { categoryPath, costPath } from "./ui/paths";
import { Tag } from "./ui/tag";
import { VerifiedBadge } from "./verified-badge";

export function ProgramCard({
  program,
  heading: Heading = "h2",
}: {
  program: ProgramSummary;
  heading?: "h2" | "h3";
}) {
  return (
    <Card as="article" tappable>
      <p className="flex flex-wrap gap-2">
        {program.category && (
          <Tag path={categoryPath(program.category)}>{CATEGORIES[program.category].label}</Tag>
        )}
        <Tag path={costPath(program.cost)}>{program.costLabel}</Tag>
      </p>
      <Heading className="mt-3 text-xl leading-tight font-extrabold">
        {/* The link covers the whole card, so it's easy to tap. */}
        <Link
          href={`/programs/${program.slug}`}
          className={cardLinkClass}
        >
          {program.title}
        </Link>
      </Heading>
      {program.provider && <p>{program.provider}</p>}
      <p className="mt-2">{program.summary}</p>
      <ul className="mt-3 space-y-1 text-sm text-muted">
        <li>{program.location}</li>
        <li>Ages: {program.ages}</li>
        <li>{program.timing}</li>
      </ul>
      {program.verified && (
        <p className="mt-3">
          <VerifiedBadge verified={program.verified} small />
        </p>
      )}
    </Card>
  );
}
