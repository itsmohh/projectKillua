import { expect, it } from "vitest";
import { finderFilters, START, toFilters } from "./finder";
import { NO_FILTERS, exploreUrl } from "./search";

it("starts with everything", () => expect(toFilters(START)).toEqual(NO_FILTERS));

it("turns answers into filters", () => {
  expect(exploreUrl(toFilters([0, 2, 1]))).toBe("/explore?trade=healthcare&cost=free&school=in_school");
});

it("covers every set of answers, each with its own address", () => {
  const urls = finderFilters().map((filters) => exploreUrl(filters));
  expect(urls).toHaveLength(4 * 7 * 3);
  expect(new Set(urls).size).toBe(urls.length);
});
