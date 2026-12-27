import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { repository } from "@/lib/data/repository";
import { buildSearchIndex } from "@/lib/data/search-index";
import { ApprenticeshipGuide } from "./apprenticeship-guide";

async function render() {
  const facts = await repository.getApprenticeshipFacts();
  const programs = await buildSearchIndex(repository);
  const html = renderToStaticMarkup(
    <ApprenticeshipGuide facts={facts} programs={programs} today={repository.today} />,
  );
  return { html: html.replaceAll("&#x27;", "'"), facts, programs };
}

describe("ApprenticeshipGuide", () => {
  it("uses every fact in the data file", async () => {
    const { html, facts } = await render();
    for (const text of facts.flatMap((fact) => fact.text)) expect(html).toContain(text);
  });

  it("lists every apprenticeship, and nothing else", async () => {
    const { html, programs } = await render();
    const linked = [...html.matchAll(/href="\/programs\/([\w-]+)"/g)].map(([, slug]) => slug);
    const expected = programs.filter((p) => p.category === "apprenticeship").map((p) => p.slug);
    expect(linked.toSorted()).toEqual(expected.toSorted());
  });
});
