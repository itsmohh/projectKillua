import path from "node:path";
import { describe, expect, it } from "vitest";
import { readDataFiles } from "./data/files";
import { programSchema } from "./data/schema";
import { digestBody, isChecked, isPaused, pickSpotChecks, type DigestIssue } from "./digest";

const live = readDataFiles(path.join(process.cwd(), "data"), "programs")
  .map((file) => programSchema.parse(JSON.parse(file.text)))
  .filter(({ status }) => status === "published")
  .slice(0, 20);
const issue = (createdOn: string, body = "- [ ] a\n- [ ] b", closed = false): DigestIssue => ({ createdOn, body, closed });

describe("checking a digest", () => {
  it("counts when every box is ticked, or the issue is closed", () => {
    expect(isChecked(issue("2027-01-04"))).toBe(false);
    expect(isChecked(issue("2027-01-04", "- [x] a\n- [ ] b"))).toBe(false);
    expect(isChecked(issue("2027-01-04", "- [x] a\n- [X] b"))).toBe(true);
    expect(isChecked(issue("2027-01-04", "- [ ] a", true))).toBe(true);
    expect(isChecked(issue("2027-01-04", ""))).toBe(false);
  });

  it("pauses after two in a row go a week without being checked", () => {
    const two = [issue("2027-01-04"), issue("2027-01-11")];
    expect(isPaused([], "2027-01-18")).toBe(false);
    expect(isPaused(two, "2027-01-17")).toBe(false);
    expect(isPaused(two, "2027-01-18")).toBe(true);
    // The new one doesn't hide the two before it.
    expect(isPaused([...two, issue("2027-01-18")], "2027-01-18")).toBe(true);
  });

  it("starts again once either of the last two, or a newer one, is checked", () => {
    const [first, second] = [issue("2027-01-04"), issue("2027-01-11")];
    expect(isPaused([{ ...first, closed: true }, second], "2027-01-18")).toBe(false);
    expect(isPaused([first, { ...second, closed: true }], "2027-01-18")).toBe(false);
    expect(isPaused([first, second, issue("2027-01-18", "- [x] a")], "2027-01-19")).toBe(false);
  });
});

describe("the digest", () => {
  const isNew = (program: { slug: string }) => live.slice(0, 8).some(({ slug }) => slug === program.slug);

  it("picks five, three of them new", () => {
    const picks = pickSpotChecks(live, isNew);
    expect(new Set(picks.map(({ slug }) => slug)).size).toBe(5);
    expect(picks.filter(isNew)).toHaveLength(3);
    // Anything that went live by itself this week is always among them.
    const automatic = (program: { slug: string }) => program.slug === live[4].slug;
    expect(pickSpotChecks(live, isNew, Math.random, automatic).filter(automatic)).toHaveLength(1);
    expect(pickSpotChecks(live, () => true)).toHaveLength(5);
    expect(pickSpotChecks(live, () => false)).toHaveLength(5);
  });

  it("links each one to our page and the official one", () => {
    const body = digestBody({
      today: "2027-01-04",
      live,
      providers: new Map(),
      liveBefore: new Set(live.slice(8).map(({ slug }) => slug)),
      published: new Set([live[0].slug]),
      waiting: [{ title: "Listing updates", url: "https://github.com/x" }],
      unreadable: [],
      paused: true,
    });
    expect(body).toContain("20 listings are live, 8 of them new since December 28, 2026.");
    expect(body.match(/^- \[ \] \[.+\]\(https:\/\/projectskillua\.vercel\.app\/programs\//gm)).toHaveLength(5);
    expect(body.match(/\[Official page\]\(https?:/g)).toHaveLength(5);
    expect(body).toContain(`automatically this week\n\n- [${live[0].title}]`);
    expect(body).toContain("is paused");
    expect(body).not.toContain("couldn't read");
  });
});
