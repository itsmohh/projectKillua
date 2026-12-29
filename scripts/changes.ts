import path from "node:path";
import { canAutoMerge, classifyFile, reviewList, urgentChanges } from "../lib/changes/classify";
import { changedFiles, commitFiles, latestMain } from "../lib/changes/git";
import { todayInNewJersey } from "../lib/data/dates";
import { publishingPaused } from "./digest-issues";
import { newListings } from "../lib/publish/new-listings";
import { listingProblems } from "../lib/publish/rules";

// npm run changes [-- --base <branch>] [--head <commit>]
//                    [--routine-only | --auto-merge | --commit [--trailer <line>]]
// Sorts everything changed since <branch> (the latest main, if left out) into
// the routine pull request, new listings for the reviewer, and what waits for
// the weekly review one.
//   --head          looks at this commit instead of your files. It's only read,
//                   never checked out, so it's safe for commits we don't trust
//   --routine-only  fails if anything needs a person, for CI
//   --auto-merge    the same, and only allows files the daily updater changes
//   --commit        saves each kind as one commit on its own branch, without
//                   touching your files. Nothing is pushed
const args = process.argv.slice(2);
const base = args.includes("--base") ? args[args.indexOf("--base") + 1] : latestMain();
const head = args.includes("--head") ? args[args.indexOf("--head") + 1] : null;
const today = todayInNewJersey();

const { start, files: changed } = changedFiles(base, head);
const files = changed.map(({ path: file, before, after }) => classifyFile(file, before, after));
const of = (kind: string) => files.filter((file) => file.kind === kind);
const print = (title: string, list: typeof files) => {
  if (list.length > 0) console.log(`${title}\n${list.map(({ path }) => `  ${path}`).join("\n")}\n`);
};

/** What can't wait for Monday, one per line. */
const urgent = files.flatMap((file) =>
  urgentChanges(file, today).map(
    ({ what, before, after }) => `  ${file.path}: ${what}: ${before} → ${after}`,
  ),
);
const printUrgent = () => {
  if (urgent.length > 0) {
    console.log(`Urgent. Open the review pull request today:\n${urgent.join("\n")}\n`);
  }
};

const trailers = args.flatMap((arg, i) => (args[i - 1] === "--trailer" ? [arg] : []));
const commit = (branch: string, message: string, paths: string[]) =>
  commitFiles(branch, message, paths, start, trailers);

/**
 * New listings that could go live without the owner, once the reviewer agrees.
 * The rest wait for the weekly review.
 */
function splitNewListings() {
  const { listings, site } = newListings(changed, path.join(process.cwd(), "data"), true);
  const paused = listings.length > 0 && publishingPaused(today);
  if (paused) console.log("Automatic publishing is paused, so new listings wait for the owner.\n");
  const all = listings.map(({ program }) => program);
  const ready: string[] = [];
  const waiting: string[] = [];
  for (const listing of listings) {
    const problems = [
      ...(paused ? ["publishing is paused"] : []),
      ...(listing.review?.agrees === false ? listing.review.problems : []),
      ...listingProblems(listing, site, all),
    ];
    (problems.length > 0 ? waiting : ready).push(...listing.paths);
    console.log(`${listing.program.slug}: ${problems.length > 0 ? `for the owner: ${problems.join("; ")}` : "for the reviewer"}`);
  }
  return { ready: [...new Set(ready)], waiting: new Set(waiting) };
}

if (args.includes("--commit") && head) {
  throw new Error("--commit saves your own files, so it can't be used with --head");
} else if (args.includes("--commit")) {
  if (of("code").length > 0) {
    print("Stopped. Only data/ may change, so undo these first:", of("code"));
    process.exitCode = 1;
  } else {
    const paths = (kind: string) => of(kind).map(({ path: file }) => file);
    const { ready, waiting } = splitNewListings();
    // A new provider can have listings in both.
    const review = paths("review").filter((file) => !ready.includes(file) || waiting.has(file));
    if (of("routine").length > 0) {
      commit("claude/updater-routine", "Refresh listing dates and data", paths("routine"));
    }
    if (review.length > 0) commit("claude/updater-waiting", "Update listings", review);
    if (ready.length > 0) commit("claude/updater-new", "Add new listings to review", ready);
    if (files.length === 0) console.log("Nothing changed, so there's no pull request to open.");
    printUrgent();
  }
} else if (args.includes("--routine-only") || args.includes("--auto-merge")) {
  const allowed = args.includes("--auto-merge")
    ? canAutoMerge
    : ({ kind }: (typeof files)[number]) => kind === "routine";
  const blocked = files.filter((file) => !allowed(file));
  print("These can't go in an auto-merge-ok pull request:", blocked);
  if (blocked.length > 0) process.exitCode = 1;
  else console.log("Only routine changes.");
} else {
  const ready = head ? [] : splitNewListings().ready;
  const review = of("review").filter((file) => !ready.includes(file.path));
  console.log();
  print("Routine pull request (auto-merge-ok):", of("routine"));
  print("New listings for the reviewer:", of("review").filter((file) => ready.includes(file.path)));
  print("Review pull request (needs-review):", review);
  print("Not for an updater pull request:", of("code"));
  printUrgent();
  if (files.length === 0) console.log("Nothing changed, so there's no pull request to open.");
  if (review.length > 0) console.log(`Paste into the review pull request:\n\n${reviewList(review)}`);
}
