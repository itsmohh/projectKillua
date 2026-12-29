import path from "node:path";
import { addDays, todayInNewJersey } from "../lib/data/dates";
import { readDataFiles } from "../lib/data/files";
import { programSchema, providerSchema } from "../lib/data/schema";
import { withCurrentStatus } from "../lib/data/status";
import { git } from "../lib/changes/git";
import { DIGEST_DAYS, DIGEST_LABEL, digestBody, digestTitle, isPaused } from "../lib/digest";
import { gh, listIssues, readDigests, REPO } from "./digest-issues";
import { readReviews } from "../lib/publish/review";
import { readState } from "../lib/schedule/state";
import { readWatchState } from "../lib/watch";

// npm run digest             prints this week's digest
// npm run digest -- --post   posts it as a GitHub issue, once a day at most
const OWNER = "itsmohh";
const FAILED_CHECKS = 3;

/** What was live a week ago, from git. */
function liveOn(date: string) {
  if (git("rev-parse", "--is-shallow-repository").trim() === "true") {
    throw new Error("This needs the repository's full history");
  }
  const commit = git("rev-list", "-1", `--before=${date}T23:59:59-05:00`, "HEAD").trim();
  // The site is younger than a week.
  if (!commit) return new Set<string>();
  // Two spaces: the listing's own status, not one of its sessions'.
  const files = git("grep", "-lE", '^  "status": "(published|closed)"', commit, "--", "data/programs");
  return new Set(files.trim().split("\n").map((file) => path.basename(file, ".json")));
}

const dataDir = path.join(process.cwd(), "data");
const today = todayInNewJersey();

const digests = readDigests();
const waiting = listIssues("labels=needs-review&state=open&per_page=50")
  .filter((issue) => issue.pull_request)
  .map(({ title, html_url }) => ({ title, url: html_url }));

const { pages } = readState(dataDir);
const watched = Object.entries(readWatchState(dataDir)).filter(([, { problem }]) => problem);
const unreadable = [
  ...new Set(
    [
      ...Object.entries(pages).filter(([, { failures, broken }]) => broken || failures >= FAILED_CHECKS),
      ...watched,
    ].map(([url, { problem }]) => `${new URL(url).host}: ${problem ?? "the page is gone"}`),
  ),
].sort();
const reviews = readReviews(dataDir);

const title = digestTitle(today);
const body = digestBody({
  today,
  live: readDataFiles(dataDir, "programs")
    .map((file) => withCurrentStatus(programSchema.parse(JSON.parse(file.text)), today))
    .filter(({ status }) => status === "published" || status === "closed"),
  providers: new Map(
    readDataFiles(dataDir, "providers").map((file) => {
      const provider = providerSchema.parse(JSON.parse(file.text));
      return [provider.slug, provider];
    }),
  ),
  liveBefore: liveOn(addDays(today, -DIGEST_DAYS)),
  published: new Set([...reviews.values()].filter(({ agrees }) => agrees).map(({ listing }) => listing)),
  waiting,
  unreadable,
  paused: isPaused(digests, today),
});

if (!process.argv.includes("--post")) {
  console.log(`${title}\n\n${body}`);
} else if (digests.some((issue) => issue.title === title)) {
  console.log("Today's digest is already posted.");
} else {
  gh("label", "create", DIGEST_LABEL, "--repo", REPO, "--force", "--color", "00784a", "--description", "The Monday digest");
  const fields = [`title=${title}`, `body=${body}`, `labels[]=${DIGEST_LABEL}`, `assignees[]=${OWNER}`];
  const issue = JSON.parse(gh("api", `repos/${REPO}/issues`, ...fields.flatMap((field) => ["-f", field])));
  console.log(`Posted ${issue.html_url}`);
}
