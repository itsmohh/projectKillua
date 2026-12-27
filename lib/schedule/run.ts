import type { Candidate } from "../data/candidates";
import { addDays, daysBetween } from "../data/dates";
import { programFacts } from "../data/facts";
import type { Program, Provider } from "../data/schema";
import { offeringStatus } from "../data/status";
import type { GetPage, PageResult } from "../verify/crawler";
import { checkSource } from "../verify/verify";
import { fingerprint, isDone, type PageState, type QueueItem, type State } from "./state";
import { CHECK_EVERY, RUN_EVERY, nextCheck, tierOf } from "./tiers";

/** The most listings to read again in one run. The rest wait for the next one. */
export const MAX_DEEP_CHECKS = 25;
/** A site that fails this many checks in a row needs a person to look. */
const MAX_FAILURES = 3;

type Input = {
  programs: Program[];
  providers: Provider[];
  state: State;
  today: string;
  getPage: GetPage;
  candidates: Candidate[];
};

export type RunResult = {
  state: State;
  /** Listings whose sources haven't changed: these can say "verified today". */
  verified: Set<string>;
  /** When to check each program next. */
  freshness: Map<string, NonNullable<Program["freshness"]>>;
  /** Everything waiting to be read again, most urgent first. */
  queue: QueueItem[];
  /** How many programs and providers were due. */
  checked: number;
  /** Pages we couldn't reach. That says nothing about the facts. */
  unreachable: { url: string; reason: string }[];
};

/**
 * One scheduler run, with no AI. It checks each due listing's pages, marks the
 * unchanged ones as verified and queues the rest for a closer look.
 */
export async function runSchedule(input: Input): Promise<RunResult> {
  const { providers, state, today, getPage, candidates } = input;
  // Drafts and archived programs aren't on the site.
  const programs = input.programs.filter(
    ({ status }) => status === "published" || status === "closed",
  );
  const listings = new Map<string, Program | Provider>(
    [...input.programs, ...providers].map((listing) => [listing.slug, listing]),
  );

  const finished = state.schedule.queue.filter((item) => isDone(item, listings.get(item.listing)));
  const queue = new Map(
    state.schedule.queue
      .filter((item) => !finished.includes(item))
      .map((item) => [item.listing, { ...item, reasons: [...item.reasons] }]),
  );
  const enqueue = ({ slug, lastVerified }: Program | Provider, reason: string) => {
    const item = queue.get(slug);
    if (!item) queue.set(slug, { listing: slug, reasons: [reason], since: today, lastVerified });
    else if (!item.reasons.includes(reason)) item.reasons.push(reason);
  };

  // Requests in force-check.json that have been dealt with.
  // Aid isn't a listing, so its entries stay until a person removes them.
  const forced = state.forced.filter(
    (entry) =>
      "aid" in entry ||
      !finished.some(
        (item) => item.listing === entry.program && item.reasons.includes(asked(entry.reason)),
      ),
  );
  for (const entry of forced) {
    if ("aid" in entry) continue;
    const { program, checkBy, reason } = entry;
    const listing = listings.get(program);
    if (listing && (checkBy === null || checkBy <= addDays(today, RUN_EVERY))) {
      enqueue(listing, asked(reason));
    }
  }

  const facts: State["schedule"]["facts"] = {};
  for (const program of programs) {
    const print = fingerprint(factsOf(program));
    const before = state.schedule.facts[program.slug];
    const isFirstRun = state.schedule.lastRun === null;
    facts[program.slug] =
      before?.fingerprint === print
        ? before
        : { fingerprint: print, changedOn: isFirstRun ? null : today };

    for (const offering of program.offerings) {
      const { applicationDeadline } = offering;
      if (
        offering.status !== "closed" &&
        applicationDeadline !== null &&
        offeringStatus(offering, today) === "closed"
      ) {
        enqueue(program, `The ${offering.term} deadline passed. Close it and look for the next one`);
      }
    }
  }

  const tier = (program: Program) => tierOf(program, today, facts[program.slug].changedOn);
  const duePrograms = programs.filter(
    (program) => !queue.has(program.slug) && isDue(program, tier(program), today),
  );
  const dueProviders = providers.filter(
    ({ slug, lastVerified }) =>
      !queue.has(slug) &&
      (lastVerified === null || daysBetween(lastVerified, today) >= CHECK_EVERY.warm),
  );

  // Read every page once, at the same time for different sites.
  const sourcePages = new Set([...programs, ...providers].flatMap(sourceUrls));
  const wanted = new Set([
    ...[...duePrograms, ...dueProviders].flatMap(sourceUrls),
    ...duePrograms.flatMap(applyUrl),
  ]);
  const results = new Map<string, PageResult>();
  await Promise.all([...wanted].map(async (url) => results.set(url, await getPage(url))));

  const inUse = new Set([...sourcePages, ...programs.flatMap(applyUrl)]);
  const pages: State["pages"] = Object.fromEntries(
    Object.entries(state.pages).filter(([url]) => inUse.has(url)),
  );
  const changed = new Set<string>();
  const unreachable: RunResult["unreachable"] = [];
  for (const [url, result] of results) {
    const before = pages[url];
    const after = nextPageState(before, result, sourcePages.has(url), today);
    if (before?.fingerprint && after.fingerprint !== before.fingerprint) changed.add(url);
    if (after.problem && !after.broken) unreachable.push({ url, reason: after.problem });
    pages[url] = after;
  }

  // A page can back up several programs. Tell them all now, because next time
  // this version of the page will look unchanged.
  for (const program of programs) {
    for (const url of sourceUrls(program)) {
      if (changed.has(url)) enqueue(program, `Page changed: ${url}`);
    }
  }

  const verified = new Set<string>();
  const freshness: RunResult["freshness"] = new Map();
  for (const listing of [...duePrograms, ...dueProviders]) {
    let allRead = true;
    for (const source of listing.sources) {
      const url = "url" in source ? pageKey(source.url) : null;
      const result = source.sourceType === "webpage" ? results.get(url!) : undefined;
      if (result && !result.ok && result.status === 304) continue;

      const check = await checkSource(source, getPage, candidates, today);
      if (check.state === "ok") continue;
      allRead = false;
      const failures = (url && pages[url]?.failures) || 0;
      if (check.state === "failed") enqueue(listing, sentence(check.reason));
      else if (failures >= MAX_FAILURES) {
        enqueue(listing, `${sentence(check.reason)} (${failures} checks in a row)`);
      }
    }
    if ("howToApply" in listing) {
      const [url] = applyUrl(listing);
      if (url && pages[url].broken) enqueue(listing, `The apply link is broken: ${url}`);
    }
    if (!allRead || queue.has(listing.slug) || listing.sources.length === 0) continue;

    verified.add(listing.slug);
    if ("howToApply" in listing) {
      const program = tier(listing);
      freshness.set(listing.slug, {
        tier: program,
        nextCheckDue: nextCheck(listing, program, today),
      });
    }
  }

  const ordered = byPriority([...queue.values()], listings, forced, today);
  return {
    state: { pages, forced, schedule: { lastRun: today, queue: ordered, facts } },
    verified,
    freshness,
    queue: ordered,
    checked: duePrograms.length + dueProviders.length,
    unreachable,
  };
}

/** Closest date first (a deadline or a "check by" day), then the oldest check. */
export function byPriority(
  queue: QueueItem[],
  listings: Map<string, Program | Provider>,
  forced: State["forced"],
  today: string,
) {
  const LATER = "9999-12-31";
  const urgent = ({ listing }: QueueItem) => {
    const record = listings.get(listing);
    const deadlines =
      record && "offerings" in record
        ? record.offerings
            .filter((o) => o.status !== "closed" && o.applicationDeadline !== null)
            .map((o) => o.applicationDeadline!)
        : [];
    const asks = forced.flatMap((f) =>
      "program" in f && f.program === listing ? [f.checkBy ?? today] : [],
    );
    return [...deadlines, ...asks, LATER].sort()[0];
  };
  const key = (item: QueueItem) => [urgent(item), item.lastVerified ?? "", item.listing].join(" ");
  return queue.toSorted((a, b) => (key(a) < key(b) ? -1 : 1));
}

/** A listing can move to a hotter tier between checks, so don't wait it out. */
function isDue({ freshness }: Program, tier: keyof typeof CHECK_EVERY, today: string) {
  if (freshness === null || freshness.nextCheckDue <= today) return true;
  const lastChecked = addDays(freshness.nextCheckDue, -CHECK_EVERY[freshness.tier]);
  return daysBetween(lastChecked, today) >= CHECK_EVERY[tier];
}

function nextPageState(
  before: PageState | undefined,
  result: PageResult,
  isSource: boolean,
  today: string,
): PageState {
  if (result.ok) {
    return {
      checkedOn: today,
      fingerprint: isSource ? fingerprint(result.page.text) : null,
      ...result.validators,
      problem: null,
      failures: 0,
      broken: false,
    };
  }
  const last = before ?? { fingerprint: null, etag: null, lastModified: null, failures: 0 };
  if (result.status === 304) {
    return { ...last, checkedOn: today, problem: null, failures: 0, broken: false };
  }
  return {
    ...last,
    checkedOn: today,
    problem: result.reason,
    failures: last.failures + 1,
    broken: result.status === 404 || result.status === 410,
  };
}

/** A page's address without "#section", which is how pages.json lists it. */
export function pageKey(address: string) {
  const url = new URL(address);
  url.hash = "";
  return url.href;
}

function sourceUrls({ sources }: Program | Provider) {
  return sources.flatMap((s) => (s.sourceType === "webpage" ? [pageKey(s.url)] : []));
}

function applyUrl({ howToApply }: Program) {
  return howToApply.url ? [pageKey(howToApply.url)] : [];
}

/** The listing without its dates of checking. */
function factsOf(program: Program) {
  const { sources, freshness, lastVerified, verificationNotes, ...facts } = program;
  void [sources, freshness, lastVerified, verificationNotes];
  return JSON.stringify([programFacts(program), facts]);
}

const asked = (reason: string) => `Asked to re-check: ${reason}`;
const sentence = (reason: string) => reason[0].toUpperCase() + reason.slice(1);
