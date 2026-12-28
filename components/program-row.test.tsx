import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { repository } from "@/lib/data/repository";
import { buildSearchIndex } from "@/lib/data/search-index";
import { ProgramRow } from "./program-row";

const [example] = await buildSearchIndex(repository);

it("says so when it doesn't know something", () => {
  const unknown = { ...example, price: null, who: null, keyFact: null, starts: null };
  const html = renderToStaticMarkup(<ProgramRow program={unknown} />);
  for (const text of ["Cost not confirmed", "Age and school rules not confirmed", "Deadline not confirmed"]) {
    expect(html).toContain(text);
  }
});

it("says when a program is partly online, in few words", () => {
  const place = (location: string) => renderToStaticMarkup(<ProgramRow program={{ ...example, location }} />);
  expect(place("Newark, NJ · Online and in person")).toContain("Newark, NJ + online");
  expect(place("Newark, NJ · In person")).not.toContain("In person");
  expect(place("Online")).toContain("Online");
});

it("links to the program's page, and marks the chosen one for screen readers", () => {
  const html = renderToStaticMarkup(<ProgramRow program={example} chosen />);
  expect(html).toContain(`href="/programs/${example.slug}"`);
  expect(html).toContain('aria-current="true"');
  expect(renderToStaticMarkup(<ProgramRow program={example} />)).not.toContain("aria-current");
});
