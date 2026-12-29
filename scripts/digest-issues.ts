import { execFileSync } from "node:child_process";
import { todayInNewJersey } from "../lib/data/dates";
import { DIGEST_LABEL, isPaused, type DigestIssue } from "../lib/digest";

export const REPO = "itsmohh/projectKillua";

export const gh = (...args: string[]) =>
  execFileSync("gh", args, { encoding: "utf8", maxBuffer: 50_000_000, stdio: ["ignore", "pipe", "inherit"] });

export type Issue = {
  title: string;
  html_url: string;
  state: string;
  body: string | null;
  created_at: string;
  pull_request?: object;
};
export const listIssues = (query: string): Issue[] => JSON.parse(gh("api", `repos/${REPO}/issues?${query}`));

/** The latest digests. Only people who can edit the repository can add a label, so nobody else can fake one. */
export function readDigests(): (DigestIssue & { title: string })[] {
  return listIssues(`labels=${DIGEST_LABEL}&state=all&per_page=10`).map(({ title, state, body, created_at }) => ({
    title,
    createdOn: todayInNewJersey(new Date(created_at)),
    closed: state === "closed",
    body: body ?? "",
  }));
}

/** Whether publishing is paused. If GitHub can't tell us, it is. */
export function publishingPaused(today: string) {
  try {
    return isPaused(readDigests(), today);
  } catch (error) {
    console.error(`Couldn't read the weekly digests, so publishing counts as paused: ${(error as Error).message}`);
    return true;
  }
}
