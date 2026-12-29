import { SHARED_SITES } from "../changes/classify";
import type { Candidate } from "../data/candidates";
import { newListingsPerDay } from "../data/limits";
import type { Program, Provider } from "../data/schema";
import { CATEGORY_KEYS, isPrivateEmployer, type Universe } from "../data/universe";
import type { GetPage } from "../verify/crawler";
import { verifyRecord } from "../verify/verify";
import { reviewCode, type Review } from "./review";

/**
 * When a new listing may go live without the owner seeing it first (CLAUDE.md,
 * rule 11). GitHub runs these rules from main, with main's data, so a listing
 * can't change what it's judged by.
 */
export type Site = {
  universe: Universe;
  /** What main has now. */
  programs: Program[];
  providers: Provider[];
};

export type NewListing = {
  program: Program;
  programText: string;
  /** Its provider, and the file's text if that's new too. */
  provider: Provider | null;
  newProviderText: string | null;
  review: Review | null;
};

/** The part of an address one organization controls, like "rutgers.edu". Null if anyone can have a page there. */
export function organization(address: string): string | null {
  const host = new URL(address).hostname.replace(/^www\./, "");
  if (SHARED_SITES.test(host)) return null;
  // Under .us, "nj.us" belongs to every town, so only the whole name counts.
  return host.endsWith(".us") ? host : host.split(".").slice(-2).join(".");
}

const isGovernment = (address: string) => new URL(address).hostname.endsWith(".gov");

/**
 * Sites on our official lists, and sites of providers we already have. Private
 * employers aren't official until the owner has approved their first listing.
 */
export function officialSites({ universe, providers }: Site) {
  const websites = [
    ...CATEGORY_KEYS.flatMap((key) =>
      universe.lists[key].institutions.filter((place) => !isPrivateEmployer(place)).map(({ website }) => website),
    ),
    ...providers.map(({ website }) => website),
  ];
  return new Set(websites.flatMap((website) => (website && organization(website)) || []));
}

export function isOfficial(address: string, sites: Set<string>) {
  const owner = organization(address);
  return isGovernment(address) || (owner !== null && sites.has(owner));
}

const words = (title: string) => title.toLowerCase().match(/[a-z0-9]+/g)?.join(" ") ?? "";

/** A program we may already have. The owner decides if it's really different. */
function lookalike(program: Program, others: Program[]) {
  const title = words(program.title);
  return others.find((other) => {
    if (other.slug === program.slug || other.providerSlug !== program.providerSlug) return false;
    const name = words(other.title);
    return (
      title.includes(name) ||
      name.includes(title) ||
      (other.category === program.category && other.trades.some((trade) => program.trades.includes(trade)))
    );
  });
}

/**
 * Everything we can tell from the files alone. `others` are the other new
 * listings going out with it.
 */
export function listingProblems({ program, provider, newProviderText }: NewListing, site: Site, others: Program[] = []) {
  const problems: string[] = [];
  const sites = officialSites(site);

  if (program.status !== "published") problems.push(`its status is ${program.status}`);
  if (program.cost.type === null) problems.push("the cost isn't confirmed");
  if (site.programs.some(({ slug }) => slug === program.slug)) problems.push("it's already on main");

  if (!provider) problems.push("its provider doesn't exist");
  else if (!provider.website || !isOfficial(provider.website, sites)) {
    problems.push("its provider is new to us and isn't on an official list");
  } else if (newProviderText !== null) {
    const same = site.providers.find(
      ({ website, externalIds }) =>
        (website && organization(website) === organization(provider.website!)) ||
        (externalIds.ipedsUnitId && externalIds.ipedsUnitId === provider.externalIds.ipedsUnitId),
    );
    if (same) problems.push(`its provider may be one we have: ${same.slug}`);
  }

  const sources = [...program.sources, ...(newProviderText !== null && provider ? provider.sources : [])];
  for (const source of sources) {
    if (!("url" in source)) problems.push("a written answer needs the owner");
    else if (!isOfficial(source.url, sites)) problems.push(`${source.url} isn't an official site`);
  }
  const home = provider?.website && organization(provider.website);
  if (home && !program.sources.some((source) => "url" in source && organization(source.url) === home)) {
    problems.push("no source is on its provider's own site");
  }
  const { url } = program.howToApply;
  if (url && !isOfficial(url, sites)) problems.push(`the apply link, ${url}, isn't on an official site`);

  const same = lookalike(program, [...site.programs, ...others]);
  if (same) problems.push(`it may be a duplicate of ${same.slug}`);
  return [...new Set(problems)];
}

/** Whether the reviewer agreed with this exact text. */
export function reviewProblems({ programText, newProviderText, review }: NewListing) {
  if (!review) return ["nobody has reviewed it yet"];
  if (!review.agrees) return review.problems.map((problem) => `the review found: ${problem}`);
  return review.reviewed === reviewCode(programText, newProviderText)
    ? []
    : ["it changed after it was reviewed"];
}

/**
 * Opens the pages. Every fact has to pass verify.ts twice: with the listing's
 * own sources, and with the ones the reviewer found. "Couldn't check" is a no.
 */
export async function pageProblems(
  { program, provider, newProviderText, review }: NewListing,
  site: Site,
  getPage: GetPage,
  candidates: Candidate[],
  today: string,
) {
  const sites = officialSites(site);
  const officialPage: GetPage = async (url) => {
    const result = await getPage(url);
    return result.ok && !isOfficial(result.page.url, sites)
      ? { ok: false, gone: true, reason: `it moved to ${result.page.url}, which isn't an official site`, status: null }
      : result;
  };
  const passes: [string, Program | Provider][] = [["", program]];
  if (review) passes.push(["with the reviewer's sources, ", { ...program, sources: review.sources }]);
  if (newProviderText !== null && provider) passes.push(["provider ", provider]);

  const problems: string[] = [];
  for (const [label, record] of passes) {
    const { failed, unchecked } = await verifyRecord(record, officialPage, candidates, today);
    problems.push(...[...failed, ...unchecked].map(({ fact, reason }) => `${label}${fact}: ${reason}`));
  }
  return problems;
}

/** What stops all of them, however good each one is. */
export function batchProblems(count: number, publishedToday: number, paused: boolean, today: string) {
  const limit = newListingsPerDay(today);
  return [
    ...(paused ? ["publishing is paused until the owner checks a weekly digest"] : []),
    ...(count === 0 ? ["there are no new listings"] : []),
    ...(count + publishedToday > limit
      ? [`${count} listings and ${publishedToday} already published today is over the limit of ${limit}`]
      : []),
  ];
}
