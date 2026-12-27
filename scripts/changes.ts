import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { classifyFile, reviewList } from "../lib/changes/classify";

// npm run changes [-- --base <branch>] [--routine-only]
// Sorts everything changed since <branch> (the latest main, if left out) into the routine and review pull
// requests. --routine-only fails if anything needs a person, for CI.
const args = process.argv.slice(2);
const git = (...command: string[]) =>
  execFileSync("git", command, {
    encoding: "utf8",
    maxBuffer: 100_000_000,
    stdio: ["ignore", "pipe", "ignore"],
  });

const latestMain = () => {
  git("fetch", "--quiet", "origin", "main");
  return "FETCH_HEAD";
};
const base = args.includes("--base") ? args[args.indexOf("--base") + 1] : latestMain();
const start = git("merge-base", base, "HEAD").trim();
const names = (output: string) => output.split("\0").filter(Boolean);
const existed = new Set(names(git("ls-tree", "-r", "-z", "--name-only", start)));
const changed = new Set([
  ...names(git("diff", "--name-only", "--no-renames", "-z", start)),
  ...names(git("ls-files", "--others", "--exclude-standard", "-z")),
]);

const files = [...changed]
  .sort()
  .map((path) =>
    classifyFile(
      path,
      existed.has(path) ? git("show", `${start}:${path}`) : null,
      existsSync(path) ? readFileSync(path, "utf8") : null,
    ),
  );
const of = (kind: string) => files.filter((file) => file.kind === kind);
const print = (title: string, list: typeof files) => {
  if (list.length > 0) console.log(`${title}\n${list.map(({ path }) => `  ${path}`).join("\n")}\n`);
};

if (args.includes("--routine-only")) {
  const blocked = files.filter(({ kind }) => kind !== "routine");
  print("These can't go in an auto-merge-ok pull request:", blocked);
  if (blocked.length > 0) process.exitCode = 1;
  else console.log("Only routine changes.");
} else {
  print("Routine pull request (auto-merge-ok):", of("routine"));
  print("Review pull request (needs-review):", of("review"));
  print("Not for an updater pull request:", of("code"));
  if (files.length === 0) console.log("Nothing changed, so there's no pull request to open.");
  if (of("review").length > 0) console.log(`Paste into the review pull request:\n\n${reviewList(files)}`);
}
