import { addDays, daysBetween } from "./data/dates";
import type { Program, Provider } from "./data/schema";
import { currentOffering, formatDate, formatDeadline, formatPrice, formatStatus, formatWho } from "./format";
import { SITE_URL } from "./site";

/**
 * The Monday digest: a GitHub issue that says what went live and gives the owner
 * a few listings to spot-check.
 */
export const DIGEST_LABEL = "digest";
export const DIGEST_DAYS = 7;
export const SPOT_CHECKS = 5;
/** New listings go first, but some spots are kept for older ones. */
const NEW_SPOT_CHECKS = 3;
/** Enough to skim. The rest are counted. */
const MAX_NEW_SHOWN = 40;

/** A digest as GitHub has it. */
export type DigestIssue = { createdOn: string; closed: boolean; body: string };

/** Checked means the owner closed the issue, or ticked every box. */
export function isChecked({ closed, body }: DigestIssue) {
  return closed || (/^- \[x\]/im.test(body) && !/^- \[ \]/m.test(body));
}

/**
 * True when the last two digests went unchecked, so nobody has looked at samples
 * for two weeks. The owner gets a week for each one. Checking the newest one
 * always ends it.
 */
export function isPaused(issues: DigestIssue[], today: string) {
  const counted = issues
    .toSorted((a, b) => (a.createdOn < b.createdOn ? 1 : -1))
    .filter((issue) => isChecked(issue) || daysBetween(issue.createdOn, today) >= DIGEST_DAYS);
  return counted.length >= 2 && counted.slice(0, 2).every((issue) => !isChecked(issue));
}

function shuffle<T>(items: T[], random: () => number): T[] {
  return items
    .map((item) => ({ item, order: random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ item }) => item);
}

/** Five random listings, up to three of them new this week, starting with any that went live without the owner. */
export function pickSpotChecks(
  live: Program[],
  isNew: (program: Program) => boolean,
  random = Math.random,
  isAutomatic: (program: Program) => boolean = () => false,
) {
  const fresh = shuffle(live.filter(isNew), random).sort((a, b) => Number(isAutomatic(b)) - Number(isAutomatic(a)));
  const older = shuffle(live.filter((program) => !isNew(program)), random);
  const first = fresh.slice(0, NEW_SPOT_CHECKS);
  return [...first, ...older, ...fresh.slice(NEW_SPOT_CHECKS)].slice(0, SPOT_CHECKS);
}

/** The page that shows the facts worth checking first. */
function officialPage({ sources, howToApply }: Program) {
  const pages = sources.filter((source) => "url" in source);
  const about = (field: string) => pages.find(({ supports }) => supports.some((name) => name.startsWith(field)));
  return (about("cost") ?? about("eligibility") ?? pages[0])?.url ?? howToApply.url;
}

export type DigestInput = {
  today: string;
  live: Program[];
  providers: Map<string, Provider>;
  /** The slugs that were live a week ago. */
  liveBefore: Set<string>;
  /** The slugs that went live without the owner. */
  published: Set<string>;
  waiting: { title: string; url: string }[];
  /** Official sites that have failed several checks in a row. */
  unreadable: string[];
  paused: boolean;
  random?: () => number;
};

export const digestTitle = (today: string) => `Weekly digest: ${formatDate(today)}`;

export function digestBody(input: DigestInput) {
  const { today, live, providers, liveBefore, published, waiting, unreadable, paused, random } = input;
  const isNew = ({ slug }: Program) => !liveBefore.has(slug);
  const name = ({ title, slug, providerSlug }: Program) =>
    `[${title}](${SITE_URL}/programs/${slug}) at ${providers.get(providerSlug)?.name ?? providerSlug}`;
  const isAutomatic = ({ slug }: Program) => published.has(slug);
  const fresh = live.filter(isNew);
  const list = (programs: Program[]) =>
    programs.length === 0
      ? "None."
      : [
          ...programs.slice(0, MAX_NEW_SHOWN).map((program) => `- ${name(program)}`),
          ...(programs.length > MAX_NEW_SHOWN ? [`- and ${programs.length - MAX_NEW_SHOWN} more`] : []),
        ].join("\n");

  const checks = pickSpotChecks(live, isNew, random, isAutomatic).map((program) => {
    const offering = currentOffering(program);
    const status = program.status === "closed" ? "closed" : (offering?.status ?? "unknown");
    const facts = [
      ["Cost", formatPrice(program.cost, program.job)],
      ["Who can apply", formatWho(program.eligibility)],
      ["Deadline", offering && formatDeadline(offering)],
      ["Status", status === "unknown" ? null : formatStatus(status)],
    ].map(([label, value]) => `${label}: ${value ?? "not confirmed"}`);
    return `- [ ] ${name(program)}\n  - We say: ${facts.join(" | ")}\n  - [Official page](${officialPage(program)})`;
  });

  return [
    `${live.length} listings are live, ${fresh.length} of them new since ${formatDate(addDays(today, -DIGEST_DAYS))}.`,
    ...(paused
      ? ["**Automatic publishing is paused** because the last two digests weren't checked. Check this one to start it again."]
      : []),
    `## Spot-check these ${checks.length}\n\nOpen both links and compare the facts. Tick the box if they match. If something is wrong, comment here with the program's name and what's wrong, then tick the box. The updater fixes it on its next run, and re-checks our other listings from the same site.`,
    checks.join("\n"),
    "## Published automatically this week",
    list(fresh.filter(isAutomatic)),
    "## Published after you approved them",
    list(fresh.filter((program) => !isAutomatic(program))),
    "## Waiting for you",
    waiting.length > 0 ? waiting.map(({ title, url }) => `- [${title}](${url})`).join("\n") : "Nothing.",
    ...(unreadable.length > 0
      ? ["## Sites we couldn't read", unreadable.map((site) => `- ${site}`).join("\n")]
      : []),
    "---\n\nTicking every box, or closing this issue, counts as checked.",
  ].join("\n\n");
}
