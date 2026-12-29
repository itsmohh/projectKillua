import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

export const git = (...command: string[]) => gitWith({}, ...command);
export function gitWith(env: Record<string, string>, ...command: string[]) {
  return execFileSync("git", command, {
    encoding: "utf8",
    env: { ...process.env, ...env },
    maxBuffer: 100_000_000,
    stdio: ["ignore", "pipe", "inherit"],
  });
}

export function latestMain() {
  git("fetch", "--quiet", "origin", "main");
  return git("rev-parse", "FETCH_HEAD").trim();
}

/** A file's text before and after, or null where there's no file. */
export type ChangedFile = { path: string; before: string | null; after: string | null };

/**
 * Every file changed since `base`: in the commit `head`, or in your own files if
 * that's null. A commit is only read, never checked out, so it's safe for
 * commits we don't trust.
 */
export function changedFiles(base: string, head: string | null): { start: string; files: ChangedFile[] } {
  const start = git("merge-base", base, head ?? "HEAD").trim();
  const names = (output: string) => output.split("\0").filter(Boolean);
  const existed = new Set(names(git("ls-tree", "-r", "-z", "--name-only", start)));
  const changed = new Set([
    ...names(git("diff", "--name-only", "--no-renames", "-z", start, ...(head ? [head] : []))),
    ...(head ? [] : names(git("ls-files", "--others", "--exclude-standard", "-z"))),
  ]);

  function read(file: string) {
    if (!head) return existsSync(file) ? readFileSync(file, "utf8") : null;
    const entry = git("ls-tree", "-z", head, "--", file);
    if (entry === "") return null;
    // Not a link, a program or a folder from another repo.
    if (!entry.startsWith("100644 blob ")) throw new Error(`${file} isn't an ordinary file`);
    return git("show", `${head}:${file}`);
  }

  return {
    start,
    files: [...changed].sort().map((file) => ({
      path: file,
      before: existed.has(file) ? git("show", `${start}:${file}`) : null,
      after: read(file),
    })),
  };
}

/** Saves these of your files as one commit on top of `start`, on its own branch. Your files stay as they are. */
export function commitFiles(branch: string, message: string, files: string[], start: string, trailers: string[]) {
  const folder = mkdtempSync(path.join(tmpdir(), "changes-"));
  const index = { GIT_INDEX_FILE: path.join(folder, "index") };
  try {
    gitWith(index, "read-tree", start);
    for (const file of files) {
      if (existsSync(file)) gitWith(index, "update-index", "--add", "--", file);
      else gitWith(index, "update-index", "--force-remove", "--", file);
    }
    const tree = gitWith(index, "write-tree").trim();
    const text = [message, trailers.join("\n")].filter(Boolean).join("\n\n");
    const id = git("commit-tree", tree, "-p", start, "-m", text).trim();
    git("branch", "--force", branch, id);
    console.log(`${branch}: ${files.length} files`);
  } finally {
    rmSync(folder, { recursive: true });
  }
}
