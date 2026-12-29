import path from "node:path";
import { changedFiles, latestMain } from "../lib/changes/git";
import { readCandidates } from "../lib/data/candidates";
import { todayInNewJersey } from "../lib/data/dates";
import { publishingPaused } from "./digest-issues";
import { run } from "../lib/ingest/run";
import { newListings } from "../lib/publish/new-listings";
import { publishedOn } from "../lib/publish/published";
import { batchProblems, listingProblems, pageProblems, reviewProblems } from "../lib/publish/rules";
import { createCrawler } from "../lib/verify/crawler";

// npm run publishable -- --base <branch> --head <commit>
// Whether a commit holds only new listings that may go live without the owner
// (CLAUDE.md, rule 11). The commit is read, never checked out, so these rules
// and the data they use come from the files you're on. GitHub runs this on main.
const args = process.argv.slice(2);
const option = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);

run("Publishing check", async () => {
  const today = todayInNewJersey();
  const dataDir = path.join(process.cwd(), "data");
  const base = option("--base") ?? latestMain();
  const head = option("--head");
  if (!head) throw new Error("Give it a commit with --head");

  const { files } = changedFiles(base, head);
  const { listings, site, rest } = newListings(files, dataDir, false);
  const problems = [
    ...rest.map((file) => `${file.path} isn't part of a new listing`),
    ...batchProblems(listings.length, publishedOn(today, base), publishingPaused(today), today),
  ];
  for (const problem of problems) console.log(`FAILED  ${problem}`);

  const all = listings.map(({ program }) => program);
  const getPage = createCrawler();
  const candidates = readCandidates();
  const checks = await Promise.all(
    listings.map(async (listing) => {
      const quick = [...listingProblems(listing, site, all), ...reviewProblems(listing)];
      return quick.length > 0 ? quick : pageProblems(listing, site, getPage, candidates, today);
    }),
  );
  listings.forEach(({ program }, i) => {
    console.log(`${program.slug}: ${checks[i].length === 0 ? "passed" : ""}`);
    for (const problem of checks[i]) console.log(`  FAILED  ${problem}`);
  });
  if (problems.length + checks.flat().length > 0) process.exitCode = 1;
});
