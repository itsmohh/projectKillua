"use client";

import Link from "next/link";
import { useState } from "react";
import { Chip } from "@/components/ui/chip";
import { buttonClass } from "@/components/ui/styles";
import { QUESTIONS, START, toFilters, type Picks } from "@/lib/finder";
import { exploreUrl } from "@/lib/search";

/** Three taps to a short list, for someone who doesn't know what to search for. */
export function Finder({
  counts,
}: {
  /** How many programs each Explore address shows. */
  counts: Record<string, number>;
}) {
  const [picks, setPicks] = useState(START);
  const countOf = (next: Picks) => counts[exploreUrl(toFilters(next))] ?? 0;
  const pick = (question: number, choice: number) =>
    picks.map((old, i) => (i === question ? choice : old));
  const count = countOf(picks);

  return (
    <div className="rounded-card border border-line bg-surface p-5 sm:p-8">
      <div className="space-y-6">
        {QUESTIONS.map(({ title, choices }, question) => (
          <fieldset key={title}>
            <legend className="mb-2 font-medium">{title}</legend>
            <div className="flex flex-wrap gap-2">
              {choices.map(({ label }, choice) => (
                <Chip
                  key={label}
                  type="radio"
                  name={`finder-${question}`}
                  checked={picks[question] === choice}
                  // A choice that would leave nothing can't be picked.
                  disabled={picks[question] !== choice && countOf(pick(question, choice)) === 0}
                  onChange={() => setPicks(pick(question, choice))}
                >
                  {label}
                </Chip>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      <p className="mt-7">
        <Link href={exploreUrl(toFilters(picks))} className={`${buttonClass()} w-full sm:w-auto`}>
          Show {count} {count === 1 ? "program" : "programs"}
        </Link>
      </p>
    </div>
  );
}
