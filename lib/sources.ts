import type { Source } from "./data/schema";

type Confirmation = Extract<Source, { sourceType: "provider_confirmation" }>;

/** One page we used, everything it backs up, and the words we took from it. */
export type SourcePage = {
  url: string;
  /** The most recent day we checked it. */
  retrievedAt: string;
  facts: string[];
  quotes: { text: string; facts: string[] }[];
};

// Plain names for the facts in `supports`, in the order the program page shows
// them. The first pattern that matches wins.
const FACT_NAMES: [RegExp, string][] = [
  // These quotes also back up the description, which has no path of its own.
  [/^title$/, "About the program"],
  [/^location\./, "Location"],
  [/^cost\.stipendOrWage$/, "Pay"],
  [/^cost\.financialAid$/, "Financial aid"],
  [/^cost\./, "Cost"],
  [/^eligibility\./, "Who can apply"],
  [/^offerings\.[^.]+\.status$/, "Application status"],
  [/^offerings\./, "Dates"],
  [/^howToApply\./, "How to apply"],
  [/^credentialEarned$/, "Certificate or credential"],
  [/^outcomes$/, "Results"],
  // Trade pages
  [/^rule$/, "License rules"],
  [/^(name|steps)$/, "Steps to a license"],
  [/^board$/, "State board"],
  // The guide to paying
  [/^what$/, "What it is"],
  [/^who$/, "Who can get it"],
  [/^amount$/, "What it pays"],
  [/^how$/, "How to get it"],
  [/^deadlines$/, "Deadlines"],
  [/^url$/, "Official page"],
];

/** ["cost.type", "cost.tuitionUsd"] becomes ["Cost"]. */
export function factNames(supports: string[]) {
  return FACT_NAMES.filter(([, name]) =>
    supports.some((fact) => nameOf(fact) === name),
  ).map(([, name]) => name);
}

function nameOf(fact: string) {
  return FACT_NAMES.find(([pattern]) => pattern.test(fact))?.[1];
}

/** Lists each page once, however many facts came from it. */
export function sourcePages(sources: Source[]): SourcePage[] {
  const pages = new Map<string, Exclude<Source, Confirmation>[]>();
  for (const source of sources) {
    if (source.sourceType === "provider_confirmation") continue;
    pages.set(source.url, [...(pages.get(source.url) ?? []), source]);
  }

  return [...pages].map(([url, used]) => ({
    url,
    retrievedAt: used.map((s) => s.retrievedAt).toSorted().at(-1)!,
    facts: factNames(used.flatMap((s) => s.supports)),
    quotes: used.flatMap(({ excerpt, supports }) =>
      excerpt === null ? [] : [{ text: excerpt, facts: factNames(supports) }],
    ),
  }));
}

export function confirmations(sources: Source[]): Confirmation[] {
  return sources.filter((s) => s.sourceType === "provider_confirmation");
}
