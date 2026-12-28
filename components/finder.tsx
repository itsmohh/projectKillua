"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Chip } from "@/components/ui/chip";
import { buttonClass } from "@/components/ui/styles";
import { QUESTIONS, START, toFilters, type Picks } from "@/lib/finder";
import { exploreUrl } from "@/lib/search";

/**
 * Three taps to a short list, for someone who doesn't know what to search for.
 * Closed until someone opens it.
 */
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
    <details className="group mt-4 rounded-card border border-line bg-surface">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-card px-5 py-4 hover:bg-sunken sm:px-6 [&::-webkit-details-marker]:hidden">
        <span>
          <span className="block text-xl font-medium">Not sure where to start?</span>
          <span className="mt-1 block text-muted">Answer three quick questions to get a short list.</span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className="size-5 shrink-0 text-primary transition-transform group-open:rotate-180"
        />
      </summary>
      <div className="space-y-6 px-5 pt-4 sm:px-6">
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
      <p className="px-5 pt-7 pb-6 sm:px-6">
        <Link href={exploreUrl(toFilters(picks))} className={`${buttonClass()} w-full sm:w-auto`}>
          Show {count} {count === 1 ? "program" : "programs"}
        </Link>
      </p>
    </details>
  );
}
