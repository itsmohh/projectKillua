"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { todayInNewJersey } from "@/lib/data/dates";
import {
  DEFAULT_SORT,
  countFilters,
  exploreUrl,
  readFilters,
  readPage,
  readSort,
  searchPrograms,
  sortPrograms,
  type FilterOptions,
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
  firstPage,
}: {
  options: FilterOptions;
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

  const results =
    index.state === "ready"
      ? sortPrograms(searchPrograms(index.programs, filters, index.today), sort, index.today)
      : null;

  return (
    <FilterForm
      filters={filters}
      sort={sort}
      options={options}
      count={results?.length}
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
        <ExploreResults results={results} filters={filters} sort={sort} page={page} />
      )}
    </FilterForm>
  );
}
