import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { daysBetween } from "./data/dates";
import { isBusySeason, isJobsSeason, isStateJobsSeason } from "./data/limits";
import { CATEGORY_KEYS, UNIVERSE_DIR, type Universe } from "./data/universe";
import { fingerprint } from "./schedule/state";
import type { GetPage } from "./verify/crawler";
import type { Page } from "./verify/page";

/**
 * The watchlist: the pages where each institution lists its programs. We read
 * them again on a schedule to find programs we don't have yet.
 */
export const DAILY_DAYS = 1;
export const WEEKLY_DAYS = 7;
export const MONTHLY_DAYS = 30;
/** The most changed pages to look into in one run. The rest wait. */
export const pagesPerRun = (today: string) => (isBusySeason(today) || isJobsSeason(today) ? 20 : 10);

/**
 * "summer" is summer, pre-college and youth programs, read weekly December to
 * March. "jobs" is summer jobs and paid internships, read weekly January to
 * April. "state-jobs" is the state's summer youth jobs grant: weekly January to
 * March, then daily in April and May. A page can be more than one. "other" is
 * always monthly.
 */
const WATCH_KINDS = ["summer", "jobs", "state-jobs", "other"] as const;
export type WatchKind = (typeof WATCH_KINDS)[number];

const text = z.string().trim().min(1);
const url = z.url({ protocol: /^https?$/ });
const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);

/** Less text than this is only a menu, or a page that needs JavaScript. It would look unchanged forever. */
const MIN_TEXT = 200;

/** data/universe/watchlist.json, by institution. */
const watchlistSchema = z.record(
  id,
  z
    .strictObject({
      pages: z.array(
        z.strictObject({
          url,
          kind: z.enum(WATCH_KINDS),
        }),
      ),
      /** Why there are no pages, or what to know about them. */
      note: text.optional(),
    })
    .refine(({ pages, note }) => pages.length > 0 || note, { message: "Add a page, or a note that says why not" }),
);
export type Watchlist = z.infer<typeof watchlistSchema>;

/** data/state/watch.json, by address. Never has a page's words, only short codes for them. */
const watchStateSchema = z.record(
  z.string(),
  z.strictObject({
    checkedOn: z.iso.date(),
    /** A code for every line and link someone has already looked at. Null until then. */
    seen: z.string().nullable(),
    /** The first day we saw something new here that nobody has looked into yet. */
    changedOn: z.iso.date().nullable(),
    problem: z.string().nullable(),
  }),
);
export type WatchState = z.infer<typeof watchStateSchema>;

/** data/candidates/watchlist.json: programs found on those pages. */
const watchLeadsSchema = z.array(
  z
    .strictObject({
      institution: id,
      title: text,
      /** Its own page, or the list it's on. */
      url,
      foundOn: z.iso.date(),
      /** Our listing for it, once there is one. It may still be waiting for the owner. */
      program: id.nullable(),
      /** Why it isn't worth listing. */
      skipped: text.nullable(),
    })
    .refine(({ program, skipped }) => !(program && skipped), { message: "A lead can't be listed and skipped" }),
);
export type WatchLead = z.infer<typeof watchLeadsSchema>[number];

const DATA = path.dirname(UNIVERSE_DIR);
const read = <T>(file: string, schema: z.ZodType<T>, empty: T): T =>
  existsSync(file) ? schema.parse(JSON.parse(readFileSync(file, "utf8"))) : empty;

export const readWatchlist = (dir = DATA) =>
  read(path.join(dir, "universe/watchlist.json"), watchlistSchema, {});
export const readWatchLeads = (dir = DATA) =>
  read(path.join(dir, "candidates/watchlist.json"), watchLeadsSchema, []);
export const readWatchState = (dir = DATA) =>
  read(path.join(dir, "state/watch.json"), watchStateSchema, {});

export function writeWatchState(state: WatchState, dir = DATA) {
  const sorted = Object.fromEntries(Object.entries(state).sort(([a], [b]) => (a < b ? -1 : 1)));
  writeFileSync(path.join(dir, "state/watch.json"), `${JSON.stringify(sorted, null, 2)}\n`);
}

/**
 * Problems with the watchlist, as messages. Every place on our lists has to be
 * on it, except seminaries and the sponsors that aren't unions: almost none of
 * those have a program for us or a website on their list.
 */
export function checkWatchlist({ lists }: Universe, watchlist: Watchlist, leads: WatchLead[]): string[] {
  const all = new Set<string>();
  const needed = new Set<string>();
  for (const key of CATEGORY_KEYS) {
    for (const { id, kind } of lists[key].institutions) {
      all.add(id);
      const isNeeded = key === "apprenticeship-sponsors" ? kind === "union" : kind !== "seminary";
      if (isNeeded) needed.add(id);
    }
  }
  return [
    ...[...needed]
      .filter((id) => !watchlist[id])
      .map((id) => `universe/watchlist.json: ${id} is missing. Add its program pages, or a note that says why not`),
    ...Object.keys(watchlist)
      .filter((id) => !all.has(id))
      .map((id) => `universe/watchlist.json: ${id} isn't on any list`),
    ...leads
      .filter(({ institution }) => !all.has(institution))
      .map(({ institution }) => `candidates/watchlist.json: ${institution} isn't on any list`),
  ];
}

/** Everything a person would see on the page, one item to a line or link. */
const itemsOn = ({ text, links }: Page) => [...new Set([...text.split("\n"), ...links])];
const code = (item: string) => fingerprint(item).slice(0, 8);
export const codesFor = (page: Page) => [...new Set(itemsOn(page).map(code))].sort().join(" ");

export type ChangedPage = {
  url: string;
  institutions: string[];
  /** More than one if it's on the watchlist for more than one place. */
  kinds: WatchKind[];
  since: string;
  /** Lines and links nobody has looked at yet, or null if the whole page is new to us. */
  added: string[] | null;
};

/** Reads each page that's due, or that still has something nobody has looked into. */
export async function runWatch(
  watchlist: Watchlist,
  state: WatchState,
  today: string,
  getPage: GetPage,
  /** Called after each page, so a run that's cut off can carry on later. */
  save: (state: WatchState) => void = () => {},
) {
  const pages = new Map<string, Omit<ChangedPage, "since" | "added">>();
  for (const [institution, { pages: list }] of Object.entries(watchlist)) {
    for (const { url, kind } of list) {
      const page = pages.get(url) ?? { url, kinds: [], institutions: [] };
      if (!page.kinds.includes(kind)) page.kinds.push(kind);
      page.institutions.push(institution);
      pages.set(url, page);
    }
  }

  /** We know we can open these, and all of each is new to us, so there's nothing to compare yet. */
  const isUnseen = ({ url }: { url: string }) =>
    Boolean(state[url]?.changedOn && state[url].seen === null && !state[url].problem);
  const due = [...pages.values()].filter((page) => {
    const { url, kinds } = page;
    const last = state[url];
    if (isUnseen(page)) return false;
    if (!last || last.changedOn !== null || last.problem !== null) return true;
    const isJobs = kinds.includes("jobs") || kinds.includes("state-jobs");
    const isWeekly = (kinds.includes("summer") && isBusySeason(today)) || (isJobs && isJobsSeason(today));
    const isDaily = kinds.includes("state-jobs") && isStateJobsSeason(today);
    const wait = isDaily ? DAILY_DAYS : isWeekly ? WEEKLY_DAYS : MONTHLY_DAYS;
    return daysBetween(last.checkedOn, today) >= wait;
  });

  const next: WatchState = Object.fromEntries(Object.entries(state).filter(([url]) => pages.has(url)));
  const changed: ChangedPage[] = [...pages.values()]
    .filter(isUnseen)
    .map((page) => ({ ...page, since: state[page.url].changedOn!, added: null }));
  const unreachable: { url: string; reason: string }[] = [];
  await Promise.all(
    due.map(async (page) => {
      const { url } = page;
      const last = state[url] ?? { seen: null, changedOn: null };
      const read = await getPage(url);
      const result =
        read.ok && read.page.text.length < MIN_TEXT
          ? { ok: false as const, reason: "it has almost no text without JavaScript" }
          : read;
      if (!result.ok) {
        unreachable.push({ url, reason: result.reason });
        next[url] = { ...last, checkedOn: today, problem: result.reason };
        return save(next);
      }
      const seen = last.seen === null ? null : new Set(last.seen.split(" "));
      const added = seen && itemsOn(result.page).filter((item) => !seen.has(code(item)));
      const isChanged = added === null || added.length > 0;
      const since = isChanged ? (last.changedOn ?? today) : null;
      next[url] = { checkedOn: today, seen: last.seen, changedOn: since, problem: null };
      save(next);
      if (since) changed.push({ ...page, since, added });
    }),
  );

  // State summer jobs, other paid jobs, then summer programs, because their deadlines come first. Then the longest wait.
  const ORDER: WatchKind[] = ["state-jobs", "jobs", "summer", "other"];
  const order = (kinds: WatchKind[]) => ORDER.findIndex((kind) => kinds.includes(kind));
  const rank = ({ kinds, since, url }: ChangedPage) => `${order(kinds)} ${since} ${url}`;
  changed.sort((a, b) => (rank(a) < rank(b) ? -1 : 1));
  unreachable.sort((a, b) => (a.url < b.url ? -1 : 1));
  return { state: next, changed, unreachable, checked: due.length, total: pages.size };
}
