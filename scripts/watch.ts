import { todayInNewJersey } from "../lib/data/dates";
import { run } from "../lib/ingest/run";
import { createCrawler } from "../lib/verify/crawler";
import {
  codesFor,
  pagesPerRun,
  readWatchState,
  readWatchlist,
  runWatch,
  writeWatchState,
} from "../lib/watch";

// npm run watch                      reads the watchlist pages that are due, and prints what's new
// npm run watch -- --done <url> ...  you've looked into these pages, so what's on them now isn't new
const args = process.argv.slice(2);
const MAX_LINES = 40;

run("Watch", async () => {
  const today = todayInNewJersey();
  const state = readWatchState();
  const watchlist = readWatchlist();
  const getPage = createCrawler();

  if (args[0] === "--done") {
    const known = new Set(Object.values(watchlist).flatMap(({ pages }) => pages.map(({ url }) => url)));
    const urls = args.slice(1);
    if (urls.length === 0) throw new Error("Give it one or more addresses from the watchlist");
    const unknown = urls.filter((url) => !known.has(url));
    if (unknown.length > 0) throw new Error(`Not on the watchlist: ${unknown.join(", ")}`);
    await Promise.all(
      urls.map(async (url) => {
        const result = await getPage(url);
        if (!result.ok) {
          state[url] = { ...(state[url] ?? { seen: null, changedOn: null }), checkedOn: today, problem: result.reason };
          return console.log(`Couldn't read ${url}, so we'll try again next time: ${result.reason}`);
        }
        state[url] = { checkedOn: today, seen: codesFor(result.page), changedOn: null, problem: null };
      }),
    );
    writeWatchState(state);
    return console.log(`Saved.`);
  }

  const result = await runWatch(watchlist, state, today, getPage, writeWatchState);
  writeWatchState(result.state);
  console.log(`Read ${result.checked} of ${result.total} watchlist pages. ${result.changed.length} have something new.`);

  const now = result.changed.slice(0, pagesPerRun(today));
  if (now.length > 0) console.log("\nLook into these now, in this order (see docs/UPDATER.md):");
  for (const { url, institutions, added } of now) {
    console.log(`\n  ${url}\n    for ${institutions.join(", ")}`);
    if (added === null) console.log("    Never looked at before. Read the whole page.");
    for (const line of added?.slice(0, MAX_LINES) ?? []) console.log(`    + ${line.slice(0, 200)}`);
    if (added && added.length > MAX_LINES) console.log(`    and ${added.length - MAX_LINES} more`);
  }
  const later = result.changed.length - now.length;
  if (later > 0) console.log(`\n${later} more wait for the next run.`);
  if (result.unreachable.length > 0) console.log("\nCouldn't read these, so we'll try again next time:");
  for (const { url, reason } of result.unreachable) console.log(`  ${url}: ${reason}`);
});
