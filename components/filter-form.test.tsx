import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { repository } from "@/lib/data/repository";
import { buildSearchIndex } from "@/lib/data/search-index";
import { DEFAULT_SORT, NO_FILTERS, filterOptions, type Filters } from "@/lib/search";
import { FilterForm } from "./filter-form";

const options = filterOptions(await buildSearchIndex(repository));
const render = (filters: Partial<Filters>) =>
  renderToStaticMarkup(
    <FilterForm filters={{ ...NO_FILTERS, ...filters }} sort={DEFAULT_SORT} options={options} onChange={() => {}}>
      results
    </FilterForm>,
  );

it("lets people remove a choice, without repeating one that a quick filter shows", () => {
  const html = render({ age: "16", deadline: "open" });
  expect(html).toContain("Remove filter: Your age, Age 16");
  expect(html).not.toContain("Remove filter: Applications");
  expect(html).toContain("Filters (2)");
});

it("counts only the hidden filters on the wide-screen button", () => {
  expect(render({ age: "16" })).toMatch(/More filters<\/span>/);
  expect(render({ age: "16", format: options.format[0].value })).toContain("More filters (1)");
});
