import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { repository } from "@/lib/data/repository";
import { buildSearchIndex } from "@/lib/data/search-index";
import { HomePage, nextDeadlines, paidPicks, topFields } from "./home-page";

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
    expect(nextDeadlines(programs, TODAY).map(({ program }) => program.slug)).toEqual(["today", "two", "later"]);
  });
});

describe("topFields", () => {
  it("puts the group's fields with the most programs first", () => {
    const [a, b, c] = ["x", "x", "y"].map((group, i) => ({ key: "abc"[i], name: "ABC"[i], group }));
    const programs = [[a, b], [b], [c]].map((trades) => ({ ...example, trades }));
    expect(topFields(programs, "x")).toMatchObject([{ key: "b", count: 2 }, { key: "a", count: 1 }]);
  });
});

describe("paidPicks", () => {
  it("puts open summer jobs first, then the soonest deadline, one from each place", () => {
    const paid = (slug: string, changes = {}) => ({
      ...program(slug, "2027-02-01"),
      cost: "paid_to_learn" as const,
      provider: slug,
      applications: "Open now",
      ...changes,
    });
    const programs = [
      paid("later", { deadlines: ["2027-03-01"] }),
      paid("sooner"),
      paid("same-place", { provider: "sooner", deadlines: ["2027-02-02"] }),
      paid("closed", { applications: "Closed right now" }),
      paid("free", { cost: "free" }),
      paid("job", { category: "summer_job", deadlines: [] }),
      paid("quiet-job", { category: "summer_job", deadlines: [], applications: null, keyFact: null }),
    ];
    expect(paidPicks(programs, TODAY).map(({ slug }) => slug)).toEqual(["job", "sooner", "later"]);
  });
});

describe("HomePage", () => {
  it("leaves out sections with nothing to show", () => {
    const html = renderToStaticMarkup(<HomePage programs={[]} pay={null} today={TODAY} />);
    expect(html).not.toContain("Next deadlines");
    expect(html).not.toContain("Free to attend");
    expect(html).not.toContain("median pay");
    expect(html).not.toContain("Get paid<");
    expect(html).not.toContain("Healthcare and tech");
    expect(html).toContain('href="/explore?age=14"');
    expect(html).toContain('href="/paying-for-it"');
    expect(html).toContain('href="/apprenticeships"');
  });

  it("shows the pay, paths and deadlines it's given", () => {
    const html = renderToStaticMarkup(
      <HomePage
        programs={[{ ...program("a", "2027-01-07"), cost: "free", price: "Free" }]}
        pay={{ href: "/career-training/x", job: "Testers", annualMedian: 51_600, year: 2030, entry: { education: "Bachelor's degree", experience: "None", training: "None" } }}
        today={TODAY}
      />,
    );
    expect(html).toContain("$52K");
    expect(html).toContain("May 2030");
    expect(html).toContain("ask for a bachelor&#x27;s degree");
    expect(html).toContain("Free to attend");
    // The owner doesn't want visitors to see how many programs we list.
    expect(html).not.toMatch(/\d+ (\w+ )?programs?\b/);
    expect(html).toContain("Next deadlines");
    expect(html).toContain('href="/programs/a"');
  });
});
