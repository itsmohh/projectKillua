import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { repository } from "@/lib/data/repository";
import { buildSearchIndex } from "@/lib/data/search-index";
import { FieldPrograms } from "./field-programs";

const field = (await repository.getTrades()).electrical;
const programs = await buildSearchIndex(repository);
const render = (shown: typeof programs) =>
  renderToStaticMarkup(<FieldPrograms fieldKey="electrical" field={field} programs={shown} />);

it("lists every program and links to the details", () => {
  const html = render(programs);
  for (const { slug } of programs) expect(html).toContain(`href="/programs/${slug}"`);
  expect(html).toContain('href="/career-training/electrical/learn-more"');
});

it("says so when a field has no programs", () => {
  expect(render([])).toContain("No programs are listed for this field yet.");
});
