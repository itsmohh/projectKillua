import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { createRepository } from "@/lib/data/repository";
import { ProgramDetails } from "./program-details";

const EXAMPLES = path.join(__dirname, "../data/_examples");
const whileOpen = createRepository(EXAMPLES, "2027-03-01");

async function render(slug: string, examples = whileOpen) {
  const program = (await examples.getProgram(slug))!;
  const provider = await examples.getProvider(program.providerSlug);
  return renderToStaticMarkup(
    <ProgramDetails program={program} provider={provider} today={examples.today} />,
  );
}

const OPEN = "example-electrical-pre-apprenticeship";
const CLOSED = "example-summer-college-program";

describe("ProgramDetails", () => {
  it("shows cost first, then eligibility, dates and the apply button", async () => {
    const html = await render(OPEN);
    const order = ["Get paid to learn", "17 to 21", "May 15, 2027", "Apply on the program"];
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
    expect(html).toContain("See how to apply on the program");
    expect(html).not.toContain(">Apply on the program");
  });

  it("has no apply button when the program is closed", async () => {
    const html = await render(CLOSED);
    expect(html).toContain("not accepting applications");
    expect(html).not.toContain("Apply on the program");
  });

  it("says which facts aren't confirmed, and links to the program's website", async () => {
    const html = await render(CLOSED);
    expect(html).toMatch(/Not confirmed: ages[^<]*Check <a href="https:/);
    expect(html).not.toContain(">Ages</dt>");
  });
});
