import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { repository } from "@/lib/data/repository";
import { buildSearchIndex } from "@/lib/data/search-index";
import { ProgramRow } from "./program-row";

const [example] = await buildSearchIndex(repository);

it("says so when it doesn't know the cost", () => {
  const unknown = { ...example, price: null };
  const html = renderToStaticMarkup(<ProgramRow program={unknown} />);
  expect(html).toContain("Cost not confirmed");
});

it("says when a program is partly online, in few words", () => {
  const place = (location: string) => renderToStaticMarkup(<ProgramRow program={{ ...example, location }} />);
  expect(place("Newark, NJ · Online and in person")).toContain("Newark, NJ + online");
  expect(place("Newark, NJ · In person")).not.toContain("In person");
  expect(place("Online")).toContain("Online");
});

it("doesn't repeat the provider in the name", () => {
  const program = { ...example, title: "Electrical Apprenticeship, IBEW Local 164", provider: "IBEW Local 164" };
  expect(renderToStaticMarkup(<ProgramRow program={program} />).match(/IBEW/g)).toHaveLength(1);
});

it("links to the program's page, and marks the chosen one for screen readers", () => {
  const html = renderToStaticMarkup(<ProgramRow program={example} chosen />);
  expect(html).toContain(`href="/programs/${example.slug}"`);
  expect(html).toContain('aria-current="true"');
  expect(renderToStaticMarkup(<ProgramRow program={example} />)).not.toContain("aria-current");
});

it("shows the status, cost, ages and place, and says what isn't confirmed", () => {
  const program = {
    ...example,
    price: "Free",
    applications: "Opens Jan 4, 2027",
    isOpen: false,
    keyFact: "Apply by Jan 8, 2027",
    location: "Paramus, NJ · In person",
    who: "Ages 18 and older · Diploma or GED needed",
  };
  const text = (changes: object) =>
    renderToStaticMarkup(<ProgramRow program={{ ...program, ...changes }} />).replace(/<[^>]+>/g, "");
  expect(text({})).toContain("Opens Jan 4, 2027");
  expect(text({})).toContain("Free · Apply by Jan 8, 2027");
  expect(text({})).toContain("Paramus, NJ · Ages 18 and older");
  const unknown = text({ applications: null, keyFact: null, starts: null, who: null });
  expect(unknown).toContain("Deadline not confirmed");
  expect(unknown).toContain("Ages not confirmed");
});
