import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { changedFiles, commitFiles, latestMain } from "../lib/changes/git";
import { readCandidates } from "../lib/data/candidates";
import { todayInNewJersey } from "../lib/data/dates";
import { programFacts, providerFacts } from "../lib/data/facts";
import { newListingsPerDay } from "../lib/data/limits";
import { publishingPaused } from "./digest-issues";
import { run } from "../lib/ingest/run";
import { newListings, type NewListingFiles } from "../lib/publish/new-listings";
import { publishedOn } from "../lib/publish/published";
import { reviewCode, type Review } from "../lib/publish/review";
import { listingProblems, pageProblems, reviewProblems } from "../lib/publish/rules";
import { createCrawler } from "../lib/verify/crawler";

// npm run review                                 what to review, without the first reading's sources or notes,
//                                                and an empty review for each one
// npm run review -- --check                      checks the finished reviews
// npm run review -- --commit [--trailer <line>]  the same, and saves the branches
const args = process.argv.slice(2);
const dataDir = path.join(process.cwd(), "data");
const UNFINISHED = "The review wasn't finished.";

run("Review", async () => {
  const today = todayInNewJersey();
  const main = latestMain();
  const { start, files } = changedFiles(main, null);
  const { listings, site, rest } = newListings(files, dataDir, true);
  if (rest.length > 0) {
    throw new Error(`Only new listings and their reviews may change here:\n${rest.map((file) => `  ${file.path}`).join("\n")}`);
  }
  const isFinished = (listing: NewListingFiles) => 
    listing.review?.reviewed === codeOf(listing) && !listing.review.problems.includes(UNFINISHED);

  if (!args.includes("--check") && !args.includes("--commit")) {
    const todo = listings.filter((listing) => !isFinished(listing));
    console.log(`${todo.length} listings to review.`);
    for (const listing of todo) {
      show(listing);
      startReview(listing, today);
    }
    return;
  }

  const all = listings.map(({ program }) => program);
  const getPage = createCrawler();
  const candidates = readCandidates();
  const passed: NewListingFiles[] = [];
  await Promise.all(
    listings.map(async (listing) => {
      const quick = [...listingProblems(listing, site, all), ...reviewProblems(listing)];
      const problems = quick.length > 0 ? quick : await pageProblems(listing, site, getPage, candidates, today);
      if (problems.length === 0) passed.push(listing);
      console.log([`${listing.program.slug}: ${problems.length === 0 ? "passed" : ""}`, ...problems.map((p) => `  FAILED  ${p}`)].join("\n"));
    }),
  );
  if (!args.includes("--commit")) return;

  const trailers = args.flatMap((arg, i) => (args[i - 1] === "--trailer" ? [arg] : []));
  // Every review goes back, so the next updater run sees what didn't pass.
  if (listings.length > 0) {
    commitFiles("claude/updater-new", "Add new listings to review", [...new Set(listings.flatMap(({ paths }) => paths))], start, trailers);
  }
  if (publishingPaused(today)) return console.log("Publishing is paused, so there's nothing to publish.");
  const room = newListingsPerDay(today) - publishedOn(today, main);
  const now = passed.sort((a, b) => (a.program.slug < b.program.slug ? -1 : 1)).slice(0, Math.max(0, room));
  if (passed.length > now.length) console.log(`${passed.length - now.length} passed but are over today's limit, so they wait.`);
  if (now.length === 0) return console.log("Nothing to publish.");
  commitFiles("claude/updater-publish", `Publish ${now.length} new listings`, [...new Set(now.flatMap(({ paths }) => paths))], start, trailers);
});

function codeOf({ programText, newProviderText }: NewListingFiles) {
  return reviewCode(programText, newProviderText);
}

/** The facts and where to look. Never how the first reading found them. */
function show({ program, provider, newProviderText }: NewListingFiles) {
  const { slug, title, category, dualEnrollment, trades, summary, description } = program;
  const value = (record: object, fact: string) => {
    const parts = fact.split(".");
    let at: unknown = record;
    for (const part of parts) {
      at = Array.isArray(at) ? at.find(({ id }) => id === part) : (at as Record<string, unknown>)[part];
    }
    return JSON.stringify(at);
  };
  const pages = new Set(program.sources.flatMap((source) => ("url" in source ? [source.url] : [])));
  console.log(`\n## ${slug}\n${title}, from ${provider?.name} (${provider?.website})`);
  console.log(`Our labels: ${JSON.stringify({ category, dualEnrollment, trades })}`);
  console.log(`Summary: ${summary}\nDescription: ${description}\nFacts to find:`);
  for (const fact of programFacts(program)) console.log(`  ${fact}: ${value(program, fact)}`);
  if (newProviderText !== null && provider) {
    console.log("New provider:");
    for (const fact of providerFacts(provider)) console.log(`  ${fact}: ${value(provider, fact)}`);
  }
  console.log(`Official pages:\n${[...pages].map((url) => `  ${url}`).join("\n")}`);
}

/** Starts as a "no", so an unfinished review never publishes anything. */
function startReview(listing: NewListingFiles, today: string) {
  const file = path.join(dataDir, "reviews", `${listing.program.slug}.json`);
  if (existsSync(file) && JSON.parse(readFileSync(file, "utf8")).reviewed === codeOf(listing)) return;
  const review: Review = {
    listing: listing.program.slug,
    reviewed: codeOf(listing),
    reviewedOn: today,
    agrees: false,
    answers: {
      rightProgram: false,
      relevant: false,
      stillOffered: false,
      wording: false,
      provider: false,
      notDuplicate: false,
    },
    sources: [],
    problems: [UNFINISHED],
  };
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(review, null, 2)}\n`);
}
