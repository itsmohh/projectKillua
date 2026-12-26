import type { Candidate } from "../data/candidates";
import type { Program, Provider } from "../data/schema";
import { providerKey } from "./names";

/** One provider and trade, with every candidate that points to it. */
export type Lead = {
  provider: string;
  city: string | null;
  website: string | null;
  trade: string;
  candidates: Candidate[];
  /** Our provider file for it, if there is one. */
  providerSlug: string | null;
  /** Our program files for this provider and trade. */
  programSlugs: string[];
};

/**
 * Groups candidates that describe the same provider and trade, and matches them
 * to listings we already have: by federal school ID first, then name and city.
 */
export function findLeads(
  candidates: Candidate[],
  providers: Provider[],
  programs: Program[],
): Lead[] {
  // Scorecard first, because it has proper names, websites and school IDs.
  const ordered = [
    ...candidates.filter((c) => c.source === "scorecard"),
    ...candidates.filter((c) => c.source !== "scorecard"),
  ];
  const leads = new Map<string, Lead>();

  for (const candidate of ordered) {
    const { name, city, website, ipedsUnitId } = candidate.provider;
    const key = providerKey(name, city);
    const listed =
      providers.find(
        (p) => ipedsUnitId !== null && p.externalIds.ipedsUnitId === ipedsUnitId,
      ) ?? providers.find((p) => providerKey(p.name, p.city) === key);

    for (const trade of candidate.trades) {
      const leadKey = `${key}|${trade}`;
      const lead = leads.get(leadKey);
      if (lead) {
        lead.candidates.push(candidate);
        lead.providerSlug ??= listed?.slug ?? null;
        continue;
      }
      leads.set(leadKey, {
        provider: name,
        city,
        website,
        trade,
        candidates: [candidate],
        providerSlug: listed?.slug ?? null,
        programSlugs: [],
      });
    }
  }

  for (const lead of leads.values()) {
    lead.programSlugs = programs
      .filter(
        (program) =>
          program.providerSlug === lead.providerSlug &&
          program.trades.includes(lead.trade),
      )
      .map((program) => program.slug);
  }
  return [...leads.values()];
}
