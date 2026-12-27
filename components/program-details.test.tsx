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

  it("shows when it was verified and links each source page once", async () => {
    const html = await render(OPEN);
    expect(html).toContain("Last verified December 26, 2026");
    expect(html.match(/href="https:\/\/example\.com\/electrical"/g)).toHaveLength(1);
  });

  it("links to a report about this program", async () => {
    expect(await render(OPEN)).toContain(`href="/report?program=${OPEN}"`);
  });

  it("says what each source was used for, and quotes it", async () => {
    const html = await render(OPEN);
    expect(html).toMatch(/Used for: [^<]*Cost, Who can apply/);
    expect(html).toContain("Tuition is $0 and you earn $15 per hour.");
  });

  it("warns when the facts haven't been checked for a while", async () => {
    expect(await render(OPEN)).toContain("May be out of date");
    const recent = createRepository(EXAMPLES, "2026-12-27");
    expect(await render(OPEN, recent)).not.toContain("May be out of date");
  });

  it("shows who confirmed a fact in writing, when, and their words", async () => {
    const program = (await whileOpen.getProgram(OPEN))!;
    program.sources.push({
      sourceType: "provider_confirmation",
      confirmedOn: "2027-01-15",
      answeredBy: "Director, Example Trades Center",
      supports: ["cost.type"],
      quote: "Everyone in the program is paid.",
    });
    const html = renderToStaticMarkup(<ProgramDetails program={program} provider={null} today="2027-03-01" />);
    expect(html).toContain("Director, Example Trades Center told us in writing: “Everyone in the program is paid.”");
    expect(html).toContain("Answered January 15, 2027");
  });

  it("doesn't say apply before applications open", async () => {
    const early = createRepository(EXAMPLES, "2027-01-31");
    const html = await render(OPEN, early);
    expect(html).toContain("See how to apply on the program");
    expect(html).not.toContain(">Apply on the program");
  });

  it("has no apply button when the program is closed", async () => {
    const html = await render(CLOSED);
    expect(html).toContain("taking applications right now");
    expect(html).not.toContain("Apply on the program");
  });

  it("says so when a fact isn't confirmed", async () => {
    const html = await render(CLOSED);
    expect(html).toMatch(/Ages<\/dt><dd>Not confirmed yet/);
  });
});
