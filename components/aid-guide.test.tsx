import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { repository } from "@/lib/data/repository";
import { AidGuide } from "./aid-guide";

async function render(today: string, change: object = {}) {
  const aid = (await repository.getAid()).map((item) => ({ ...item, ...change }));
  return renderToStaticMarkup(<AidGuide aid={aid} programs={[]} today={today} />);
}

describe("AidGuide", () => {
  it("shows every kind of aid with its official page", async () => {
    const html = await render("2026-12-27");
    for (const { name, url } of await repository.getAid()) {
      expect(html).toContain(`>${name}</h3>`);
      expect(html).toContain(`href="${url}"`);
    }
  });

  it("puts paid and free training before grants", async () => {
    const html = await render("2026-12-27");
    const order = ["Registered apprenticeship", "Job Corps", "The FAFSA", "Federal Pell Grant"];
    const places = order.map((name) => html.indexOf(`>${name}</h3>`));
    expect(places).toEqual(places.toSorted((a, b) => a - b));
  });

  it("shows a deadline through its last day, then stops", async () => {
    const deadlines = [{ label: "Spring", date: "2027-02-15" }];
    expect(await render("2027-02-15", { deadlines })).toContain("February 15, 2027");
    expect(await render("2027-02-16", { deadlines })).not.toContain("Deadlines</dt>");
  });

  it("says when the state may change its deadlines, with the day we checked", async () => {
    const change = { deadlinesUnderReview: true, lastVerified: "2027-01-02" };
    const note = "These are the dates the state posted as of January 2, 2027.";
    expect(await render("2027-01-03", change)).toContain(note);
    expect(await render("2027-01-03", { ...change, deadlinesUnderReview: false })).not.toContain(note);
  });

  it("leaves out facts we couldn't confirm", async () => {
    expect(await render("2026-12-27", { amount: null })).not.toContain("Amount</dt>");
  });

  it("links to every part of the page", async () => {
    const html = await render("2026-12-27");
    const links = [...html.matchAll(/href="#([\w-]+)"/g)].map(([, id]) => id);
    const sections = [...html.matchAll(/<section id="([\w-]+)"/g)].map(([, id]) => id);
    expect(links.length).toBeGreaterThan(0);
    expect(links).toEqual(sections);
  });
});
