import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { todayInNewJersey } from "../lib/data/dates";
import { canAutoMerge, classifyFile, reviewList, urgentChanges } from "../lib/changes/classify";

// npm run changes [-- --base <branch>] [--head <commit>]
//                    [--routine-only | --auto-merge | --commit [--trailer <line>]]
// Sorts everything changed since <branch> (the latest main, if left out) into
// the routine pull request and what waits for the weekly review one.
//   --head          looks at this commit instead of your files. It's only read,
//                   never checked out, so it's safe for commits we don't trust
//   --routine-only  fails if anything needs a person, for CI
//   --auto-merge    the same, and only allows files the daily updater changes
//   --commit        saves each kind as one commit on its own branch, without
//                   touching your files. Nothing is pushed
const args = process.argv.slice(2);
const git = (...command: string[]) => gitWith({}, ...command);
function gitWith(env: Record<string, string>, ...command: string[]) {
  return execFileSync("git", command, {
    encoding: "utf8",
    env: { ...process.env, ...env },
    maxBuffer: 100_000_000,
    stdio: ["ignore", "pipe", "inherit"],
  });
}

const latestMain = () => {
  git("fetch", "--quiet", "origin", "main");
  return "FETCH_HEAD";
};
const base = args.includes("--base") ? args[args.indexOf("--base") + 1] : latestMain();
const head = args.includes("--head") ? args[args.indexOf("--head") + 1] : null;
const start = git("merge-base", base, head ?? "HEAD").trim();
const names = (output: string) => output.split("\0").filter(Boolean);
const existed = new Set(names(git("ls-tree", "-r", "-z", "--name-only", start)));
const changed = new Set([
  ...names(git("diff", "--name-only", "--no-renames", "-z", start, ...(head ? [head] : []))),
  ...(head ? [] : names(git("ls-files", "--others", "--exclude-standard", "-z"))),
]);

/** The file as it is now, or null if it's gone. */
function read(file: string) {
  if (!head) return existsSync(file) ? readFileSync(file, "utf8") : null;
  const entry = git("ls-tree", "-z", head, "--", file);
  if (entry === "") return null;
  // Not a link, a program or a folder from another repo.
  if (!entry.startsWith("100644 blob ")) throw new Error(`${file} isn't an ordinary file`);
  return git("show", `${head}:${file}`);
}

const files = [...changed]
  .sort()
  .map((file) =>
    classifyFile(
      file,
      existed.has(file) ? git("show", `${start}:${file}`) : null,
      read(file),
    ),
  );
const of = (kind: string) => files.filter((file) => file.kind === kind);
const print = (title: string, list: typeof files) => {
  if (list.length > 0) console.log(`${title}\n${list.map(({ path }) => `  ${path}`).join("\n")}\n`);
};

/** What can't wait for Monday, one per line. */
const urgent = files.flatMap((file) =>
  urgentChanges(file, todayInNewJersey()).map(
    ({ what, before, after }) => `  ${file.path}: ${what}: ${before} → ${after}`,
  ),
);
const printUrgent = () => {
  if (urgent.length > 0) {
    console.log(`Urgent. Open the review pull request today:\n${urgent.join("\n")}\n`);
  }
};

/** One commit on top of main with only these files. */
function commit(branch: string, message: string, list: typeof files) {
  const folder = mkdtempSync(path.join(tmpdir(), "changes-"));
  const index = { GIT_INDEX_FILE: path.join(folder, "index") };
  try {
    gitWith(index, "read-tree", start);
    for (const { path: file } of list) {
      if (existsSync(file)) gitWith(index, "update-index", "--add", "--", file);
      else gitWith(index, "update-index", "--force-remove", "--", file);
    }
    const tree = gitWith(index, "write-tree").trim();
    const trailers = args.flatMap((arg, i) => (args[i - 1] === "--trailer" ? [arg] : []));
    const text = [message, trailers.join("\n")].filter(Boolean).join("\n\n");
    const id = git("commit-tree", tree, "-p", start, "-m", text).trim();
    git("branch", "--force", branch, id);
    console.log(`${branch}: ${list.length} files`);
  } finally {
    rmSync(folder, { recursive: true });
  }
}

if (args.includes("--commit") && head) {
  throw new Error("--commit saves your own files, so it can't be used with --head");
} else if (args.includes("--commit")) {
  if (of("code").length > 0) {
    print("Stopped. Only data/ may change, so undo these first:", of("code"));
    process.exitCode = 1;
  } else {
    if (of("routine").length > 0) {
      commit("claude/updater-routine", "Refresh listing dates and data", of("routine"));
    }
    if (of("review").length > 0) commit("claude/updater-waiting", "Update listings", of("review"));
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
  print("Routine pull request (auto-merge-ok):", of("routine"));
  print("Review pull request (needs-review):", of("review"));
  print("Not for an updater pull request:", of("code"));
  printUrgent();
  if (files.length === 0) console.log("Nothing changed, so there's no pull request to open.");
  if (of("review").length > 0) console.log(`Paste into the review pull request:\n\n${reviewList(files)}`);
}
