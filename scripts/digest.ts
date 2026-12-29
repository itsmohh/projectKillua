import { execFileSync } from "node:child_process";
import path from "node:path";
import { addDays, todayInNewJersey } from "../lib/data/dates";
import { readDataFiles } from "../lib/data/files";
import { programSchema, providerSchema } from "../lib/data/schema";
import { withCurrentStatus } from "../lib/data/status";
import { DIGEST_DAYS, DIGEST_LABEL, digestBody, digestTitle, isPaused, type DigestIssue } from "../lib/digest";
import { readState } from "../lib/schedule/state";

// npm run digest             prints this week's digest
// npm run digest -- --post   posts it as a GitHub issue, once a day at most
const REPO = "itsmohh/projectKillua";
const OWNER = "itsmohh";
const FAILED_CHECKS = 3;

const run = (command: string, args: string[]) =>
  execFileSync(command, args, { encoding: "utf8", maxBuffer: 50_000_000 });
const github = <T>(address: string): T => JSON.parse(run("gh", ["api", `repos/${REPO}/${address}`]));

/** What was live a week ago, from git. */
function liveOn(date: string) {
  if (run("git", ["rev-parse", "--is-shallow-repository"]).trim() === "true") {
    throw new Error("This needs the repository's full history");
  }
  const commit = run("git", ["rev-list", "-1", `--before=${date}T23:59:59-05:00`, "HEAD"]).trim();
  // The site is younger than a week.
  if (!commit) return new Set<string>();
  // Two spaces: the listing's own status, not one of its sessions'.
  const files = run("git", ["grep", "-lE", '^  "status": "(published|closed)"', commit, "--", "data/programs"]);
  return new Set(files.trim().split("\n").map((file) => path.basename(file, ".json")));
}

const dataDir = path.join(process.cwd(), "data");
const today = todayInNewJersey();

type Issue = { title: string; html_url: string; state: string; body: string | null; created_at: string; pull_request?: object };
// Only people who can edit the repository can add a label, so nobody else can fake one.
const digests = github<Issue[]>(`issues?labels=${DIGEST_LABEL}&state=all&per_page=10`);
const issues: DigestIssue[] = digests.map(({ state, body, created_at }) => ({
  createdOn: todayInNewJersey(new Date(created_at)),
  closed: state === "closed",
  body: body ?? "",
}));
const waiting = github<Issue[]>("issues?labels=needs-review&state=open&per_page=50")
  .filter((issue) => issue.pull_request)
  .map(({ title, html_url }) => ({ title, url: html_url }));

const { pages } = readState(dataDir);
const unreadable = [
  ...new Set(
    Object.entries(pages)
      .filter(([, { failures, broken }]) => broken || failures >= FAILED_CHECKS)
      .map(([url, { problem }]) => `${new URL(url).host}: ${problem ?? "the page is gone"}`),
  ),
].sort();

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
  waiting,
  unreadable,
  paused: isPaused(issues, today),
});

if (!process.argv.includes("--post")) {
  console.log(`${title}\n\n${body}`);
} else if (digests.some((issue) => issue.title === title)) {
  console.log("Today's digest is already posted.");
} else {
  run("gh", ["label", "create", DIGEST_LABEL, "--repo", REPO, "--force", "--color", "00784a", "--description", "The Monday digest"]);
  const fields = [`title=${title}`, `body=${body}`, `labels[]=${DIGEST_LABEL}`, `assignees[]=${OWNER}`];
  const issue = JSON.parse(run("gh", ["api", `repos/${REPO}/issues`, ...fields.flatMap((field) => ["-f", field])]));
  console.log(`Posted ${issue.html_url}`);
}
