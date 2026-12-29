import type { Program, Provider } from "./schema";

/**
 * The filled-in facts in a record, as the paths its sources must list in
 * `supports`. Offerings are addressed by id ("offerings.summer-2027.startDate")
 * so paths stay valid when a new cycle is added.
 *
 * An offering marked open needs a source that says so, unless its opening date
 * does. We never assume that applications are open.
 *
 * Our own labels (status, category, trades, codes) and the summary and
 * description aren't included: they must not add facts of their own.
 */
export function programFacts(program: Program): string[] {
  const { title, credentialEarned, outcomes } = program;
  return [
    ...filled("", { title, credentialEarned, outcomes }),
    ...filled("location.", program.location),
    ...filled("eligibility.", program.eligibility),
    ...filled("cost.", program.cost),
    ...filled("job.", program.job ?? {}),
    ...filled("howToApply.", program.howToApply),
    ...program.offerings.flatMap((offering) =>
      filled(`offerings.${offering.id}.`, {
        ...offering,
        id: null,
        // Says that something is missing, so there's nothing to quote.
        detailsNotPostedFor: null,
        status:
          offering.status === "open" && offering.applicationOpens === null
            ? offering.status
            : null,
      }),
    ),
  ];
}

export function providerFacts(provider: Provider): string[] {
  const { name, website, state, county, city } = provider;
  return filled("", { name, website, state, county, city });
}

function filled(prefix: string, fields: Record<string, unknown>) {
  return Object.entries(fields)
    .filter(([, value]) => value !== null)
    .map(([key]) => prefix + key);
}
