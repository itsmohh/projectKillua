"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { todayInNewJersey } from "@/lib/data/dates";
import {
  DEFAULT_SORT,
  NO_FILTERS,
  confirmedFirst,
  correctSearch,
  countFilters,
  exploreUrl,
  readFilters,
  readPage,
  readSort,
  searchPrograms,
  sortPrograms,
  type Field,
  type FilterOptions,
  type Filters,
  type ProgramSummary,
} from "@/lib/search";
import { ExploreResults } from "./explore-results";
import { FilterForm } from "./filter-form";
import { buttonClass } from "@/components/ui/styles";

type Index =
  | { state: "loading" }
  | { state: "failed" }
  | { state: "ready"; programs: ProgramSummary[]; today: string };

/** Search and filters. The URL holds every choice, so results can be shared. */
export function Explorer({
  options,
  fields,
  firstPage,
}: {
  options: FilterOptions;
  /** Every career field, to link to from a search. */
  fields: Field[];
  /** The unfiltered first page, shown while the index downloads. */
  firstPage: React.ReactNode;
}) {
  const params = useSearchParams();
  const filters = readFilters(params, options);
  const sort = readSort(params.get("sort"));
  const page = readPage(params.get("page"));
  const isFirstPage =
    countFilters(filters) === 0 && sort === DEFAULT_SORT && page === 1;
  const [index, setIndex] = useState<Index>({ state: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/search-index.json", { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
      })
      .then((programs: ProgramSummary[]) =>
        setIndex({ state: "ready", programs, today: todayInNewJersey() }),
      )
      .catch(() => {
        if (!controller.signal.aborted) setIndex({ state: "failed" });
      });
    return () => controller.abort();
  }, [attempt]);

  const find = (wanted: Filters) =>
    index.state === "ready" ? searchPrograms(index.programs, wanted, index.today) : [];
  // If the search finds nothing at all, it may be misspelled.
  const corrected =
    index.state === "ready" && filters.q !== "" && find({ ...NO_FILTERS, q: filters.q }).length === 0
      ? correctSearch(index.programs, filters.q)
      : null;
  const used = corrected === null ? filters : { ...filters, q: corrected };
  const results =
    index.state === "ready"
      ? confirmedFirst(sortPrograms(find(used), sort, index.today), used)
      : null;

  return (
    <FilterForm
      filters={filters}
      sort={sort}
      options={options}
      count={results?.length}
      countFor={
        results ? (name, value) => find({ ...used, [name]: value }).length : undefined
      }
      onChange={(nextFilters, nextSort) =>
        window.history.pushState(null, "", exploreUrl(nextFilters, nextSort))
      }
    >
      {index.state === "loading" &&
        (isFirstPage ? (
          firstPage
        ) : (
          <p role="status" className="mt-4">
            Loading programs…
          </p>
        ))}
      {index.state === "failed" && (
        <div role="alert" className="mt-4">
          <p>Programs couldn&apos;t be loaded. Check your connection and try again.</p>
          <button
            type="button"
            onClick={() => {
              setIndex({ state: "loading" });
              setAttempt(attempt + 1);
            }}
            className={`${buttonClass()} mt-3`}
          >
            Try again
          </button>
        </div>
      )}
      {results && (
        <ExploreResults
          results={results}
          filters={filters}
          sort={sort}
          page={page}
          fields={fields}
          corrected={corrected}
        />
      )}
    </FilterForm>
  );
}
