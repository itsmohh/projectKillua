import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { repository } from "@/lib/data/repository";
import { WorkingGuide } from "./working-guide";

const facts = await repository.getWorkingFacts();
const render = (hasJobs: boolean) =>
  renderToStaticMarkup(<WorkingGuide facts={facts} hasJobs={hasJobs} today={repository.today} />).replaceAll("&#x27;", "'");

it("uses every fact in the data file", () => {
  const html = render(true);
  for (const text of facts.flatMap((fact) => fact.text)) expect(html).toContain(text);
});

it("only uses the state Department of Labor", () => {
  for (const source of facts.flatMap(({ sources }) => sources)) {
    expect("url" in source && source.url).toMatch(/^https:\/\/www\.nj\.gov\/labor\//);
  }
});

it("links to summer jobs only if we list some", () => {
  expect(render(true)).toContain("path=summer_job");
  expect(render(false)).not.toContain("path=summer_job");
});
