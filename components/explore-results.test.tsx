import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { repository } from "@/lib/data/repository";
import { buildSearchIndex } from "@/lib/data/search-index";
import { DEFAULT_SORT, NO_FILTERS, type Filters } from "@/lib/search";
import { ExploreResults } from "./explore-results";

const [example] = await buildSearchIndex(repository);
const known = { ...example, slug: "known", minAge: 14, maxAge: null };
const unknown = { ...example, slug: "unknown", minAge: null, maxAge: null };
const show = (results: (typeof example)[], filters: Partial<Filters>) =>
  renderToStaticMarkup(
    <ExploreResults results={results} filters={{ ...NO_FILTERS, ...filters }} sort={DEFAULT_SORT} page={1} />,
  );

it("splits the list by whether the program confirms your age", () => {
  const html = show([known, unknown], { age: "16" });
  const at = ["Open to age 16", "/programs/known", "Age not confirmed", "/programs/unknown"].map((text) => html.indexOf(text));
  expect(at).toEqual(at.toSorted((a, b) => a - b));
  expect(at[0]).toBeGreaterThan(0);
});

it("leaves out a list with nothing in it", () => {
  expect(show([known], { age: "16" })).not.toContain("Age not confirmed");
  const html = show([unknown], { age: "16" });
  expect(html).not.toContain("Open to age 16");
  expect(html).toContain("None of these say they take age 16");
  expect(show([known, unknown], {})).not.toContain("Open to age");
});
