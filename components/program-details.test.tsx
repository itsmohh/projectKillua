import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { createRepository } from "@/lib/data/repository";
import { buildSearchIndex } from "@/lib/data/search-index";
import type { ProgramSummary } from "@/lib/search";
import type { Program } from "@/lib/data/schema";
import { ProgramDetails } from "./program-details";

const EXAMPLES = path.join(__dirname, "../data/_examples");
const whileOpen = createRepository(EXAMPLES, "2027-03-01");

async function render(slug: string, examples = whileOpen, similar: ProgramSummary[] = [], changes: Partial<Program> = {}) {
  const program = { ...(await examples.getProgram(slug))!, ...changes };
  const provider = await examples.getProvider(program.providerSlug);
  return renderToStaticMarkup(
    <ProgramDetails
      program={program}
      provider={provider}
      similar={similar}
      today={examples.today}
    />,
  );
}

const OPEN = "example-electrical-pre-apprenticeship";
const CLOSED = "example-summer-college-program";

describe("ProgramDetails", () => {
  it("starts with the price, dates and apply button, then the other facts", async () => {
    const html = await render(OPEN);
    const order = ["Get paid to learn", "Open now · Apply by May 15, 2027", "Apply on the program", "17 to 21"];
    const positions = order.map((text) => html.indexOf(text));
    expect(positions).not.toContain(-1);
    expect(positions).toEqual(positions.toSorted((a, b) => a - b));
  });

  it("shows when it was verified, and links to the program but not our sources", async () => {
    const html = await render(OPEN);
    expect(html).toContain("Last verified December 26, 2026");
    expect(html).not.toContain("Tuition is $0 and you earn $15 per hour.");
    expect(html).not.toContain(">Sources<");
  });

  it("lists similar programs, and hides the section when there are none", async () => {
    expect(await render(OPEN)).not.toContain("Similar programs");
    const similar = (await buildSearchIndex(whileOpen)).filter(({ slug }) => slug === CLOSED);
    const html = await render(OPEN, whileOpen, similar);
    expect(html).toContain("Similar programs");
    expect(html).toContain(`href="/programs/${CLOSED}"`);
  });

  it("links to a report about this program", async () => {
    expect(await render(OPEN)).toContain(`href="/report?program=${OPEN}"`);
  });

  it("warns when the facts haven't been checked for a while", async () => {
    expect(await render(OPEN)).toContain("May be out of date");
    const recent = createRepository(EXAMPLES, "2026-12-27");
    expect(await render(OPEN, recent)).not.toContain("May be out of date");
  });

  it("doesn't say apply before applications open", async () => {
    const early = createRepository(EXAMPLES, "2027-01-31");
    const html = await render(OPEN, early);
    expect(html).toContain(">See how to apply<");
    expect(html).not.toContain(">Apply on the program");
  });

  it("shows the same facts beside the list on Explore, with a link to the full page", async () => {
    const program = (await whileOpen.getProgram(OPEN))!;
    const html = renderToStaticMarkup(
      <ProgramDetails panel program={program} provider={null} similar={[]} today={whileOpen.today} />,
    );
    // Explore already has the page's h1.
    expect(html).not.toContain("<h1");
    expect(html).toContain(`href="/programs/${OPEN}"`);
    for (const text of ["Get paid to learn", "Ages 17 to 21", "Apply by May 15, 2027", "Apply on the program"]) {
      expect(html).toContain(text);
    }
  });

  it("offers the deadline for a calendar only while there's one to come", async () => {
    expect(await render(OPEN)).toContain(`href="/programs/${OPEN}/deadline.ics"`);
    expect(await render(OPEN, createRepository(EXAMPLES, "2027-05-16"))).not.toContain("deadline.ics");
    expect(await render(CLOSED)).not.toContain("deadline.ics");
  });

  it("has no apply button when the program is closed", async () => {
    const html = await render(CLOSED);
    expect(html).not.toContain("Go to the program");
    expect(html).toContain("Not accepting applications");
    expect(html).not.toContain("Apply on the program");
  });

  it("says which facts aren't confirmed, and links to the program's website", async () => {
    expect(await render(OPEN)).not.toContain("Ask before you apply");
    const html = await render(OPEN, whileOpen, [], { offerings: [] });
    expect(html).toMatch(/couldn&#x27;t confirm these\. Check <a href="https:/);
    expect(html).toContain("<li>When does it start?</li>");
    expect(html).not.toMatch(/<dd[^>]*><\/dd>/);
  });

  it("has the same sections and lines when little is known", async () => {
    const program = (await whileOpen.getProgram(OPEN))!;
    const html = await render(OPEN, whileOpen, [], {
      offerings: [],
      cost: { ...program.cost, type: null, tuitionUsd: null, stipendOrWage: null, costNotes: null, financialAid: null },
      eligibility: {
        ...program.eligibility,
        whoApplies: null, minAge: null, maxAge: null, gradeLevels: null,
        diplomaOrGedRequired: null, residencyRequired: null, otherRequirements: null,
      },
    });
    for (const title of ["At a glance", "About", "Who can apply", "Cost and aid", "How to apply"]) {
      expect(html).toContain(`>${title}</h2>`);
    }
    for (const line of ["Cost", "Age and school rules", "Dates"]) {
      expect(html).toContain(`${line} not confirmed`);
    }
  });

  it("shows a summer job's pay, hours and the state's rule on working papers", async () => {
    const program = (await whileOpen.getProgram(OPEN))!;
    const job = { payType: null, payUsd: null, payMaxUsd: null, payYear: null, hours: "25 hours a week", workingPapers: true };
    const show = (minAge: number) =>
      renderToStaticMarkup(
        <ProgramDetails
          program={{ ...program, category: "summer_job", job, eligibility: { ...program.eligibility, minAge } }}
          provider={null}
          similar={[]}
          workingPapersRule="You need papers."
          today={whileOpen.today}
        />,
      );
    const html = show(16);
    expect(html).toContain("Pay and hours");
    expect(html).toContain("Paid, amount not posted");
    expect(html).toContain("25 hours a week");
    expect(html).toContain("You need papers. This program asks to see them.");
    expect(html).toContain("How much does it pay?");
    expect(html).not.toContain("Cost and aid");
    expect(show(18)).not.toContain("You need papers.");
  });
});
