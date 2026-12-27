import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { repository } from "@/lib/data/repository";
import { buildSearchIndex } from "@/lib/data/search-index";
import { HomePage, nextDeadlines } from "./home-page";

const TODAY = "2027-01-01";
const [example] = await buildSearchIndex(repository);
const program = (slug: string, ...deadlines: string[]) => ({ ...example, slug, deadlines });

describe("nextDeadlines", () => {
  it("puts the soonest first, and skips passed and missing dates", () => {
    const programs = [
      program("later", "2027-03-01"),
      program("none"),
      program("passed", "2026-12-31"),
      program("two", "2026-12-01", "2027-02-01"),
      program("today", TODAY),
    ];
    expect(nextDeadlines(programs, TODAY).map(({ slug }) => slug)).toEqual(["today", "two", "later"]);
  });
});

describe("HomePage", () => {
  it("leaves out sections with nothing to show", () => {
    const html = renderToStaticMarkup(<HomePage programs={[]} today={TODAY} />);
    expect(html).not.toContain("Next deadlines");
    expect(html).not.toContain("Find something free");
    expect(html).toContain("Learn a trade");
  });
});
