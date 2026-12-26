import type { Candidate, Decisions } from "../data/candidates";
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

/** The leads left after the decisions in data/candidates/decisions.json. */
export function applyDecisions(leads: Lead[], { exclude, notDuplicates }: Decisions) {
  const isFor = (lead: Lead, about: { provider: string; city: string }) =>
    lead.candidates.some(
      ({ provider }) =>
        providerKey(provider.name, provider.city) ===
        providerKey(about.provider, about.city),
    );
  const kept = leads.filter(
    (lead) =>
      !exclude.some(
        (entry) => isFor(lead, entry) && (!entry.trade || entry.trade === lead.trade),
      ),
  );
  return {
    kept,
    excluded: leads.length - kept.length,
    /** Providers that could be duplicates and that nobody has checked. */
    toCheck: kept.filter(
      (lead) =>
        lead.candidates.every(({ provider }) => !provider.ipedsUnitId) &&
        !notDuplicates.some((entry) => isFor(lead, entry)),
    ),
  };
}

/**
 * Groups candidates that describe the same provider and trade, and matches them
 * to listings we already have. Both go by federal school ID (IPEDS) first, then
 * by name and city.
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
  const groups = new Map<string, string>();
  /** What to call each group, so one school has one name and website. */
  const labels = new Map<string, Candidate["provider"]>();

  for (const candidate of ordered) {
    const { name, city, ipedsUnitId } = candidate.provider;
    const key = providerKey(name, city);
    const group = ipedsUnitId ?? groups.get(key) ?? key;
    if (!groups.has(key)) groups.set(key, group);
    const label = labels.get(group) ?? candidate.provider;
    labels.set(group, label);
    const listed =
      providers.find(
        (p) => ipedsUnitId !== null && p.externalIds.ipedsUnitId === ipedsUnitId,
      ) ?? providers.find((p) => providerKey(p.name, p.city) === key);

    for (const trade of Object.keys(candidate.trades)) {
      const leadKey = `${group}|${trade}`;
      const lead = leads.get(leadKey);
      if (lead) {
        lead.candidates.push(candidate);
        lead.providerSlug ??= listed?.slug ?? null;
        continue;
      }
      leads.set(leadKey, {
        provider: label.name,
        city: label.city,
        website: label.website,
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
