import path from "node:path";
import { describe, expect, it } from "vitest";
import { programFacts } from "./data/facts";
import { createRepository } from "./data/repository";
import { factNames, sourcePages } from "./sources";

const page = (url: string, retrievedAt: string, excerpt: string, supports: string[]) => ({
  sourceType: "webpage" as const, url, retrievedAt, excerpt, supports, apiRecordId: null,
});

describe("sourcePages", () => {
  it("lists a page once, with everything it backs up and its latest check", () => {
    const pages = sourcePages([
      page("https://a.example/", "2026-12-01", "Tuition is $50.", ["cost.tuitionUsd", "cost.type"]),
      page("https://b.example/", "2026-12-02", "Ages 16 and up.", ["eligibility.minAge"]),
      page("https://a.example/", "2026-12-20", "Apply by May 1, 2027.", ["offerings.spring.applicationDeadline"]),
    ]);
    expect(pages.map(({ url, retrievedAt, facts }) => [url, retrievedAt, facts])).toEqual([
      ["https://a.example/", "2026-12-20", ["Cost", "Dates"]],
      ["https://b.example/", "2026-12-02", ["Who can apply"]],
    ]);
    expect(pages[0].quotes[0]).toEqual({ text: "Tuition is $50.", facts: ["Cost"] });
  });
});

describe("factNames", () => {
  it("has a name for every fact in every real listing", async () => {
    const repository = createRepository(path.join(__dirname, "../data"), "2026-12-26");
    for (const program of await repository.listPrograms()) {
      for (const fact of programFacts(program)) {
        expect(factNames([fact]), fact).toHaveLength(1);
      }
    }
  });
});
