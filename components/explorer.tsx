"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { todayInNewJersey } from "@/lib/data/dates";
import {
  countFilters,
  exploreUrl,
  readFilters,
  readPage,
  searchPrograms,
  type FilterOptions,
  type ProgramSummary,
} from "@/lib/search";
import { ExploreResults } from "./explore-results";
import { FilterForm } from "./filter-form";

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
  const page = readPage(params.get("page"));
  const isFirstPage = countFilters(filters) === 0 && page === 1;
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

  return (
    <>
      <FilterForm
        filters={filters}
        options={options}
        onChange={(next) =>
          window.history.pushState(null, "", exploreUrl(next))
        }
      />
      {index.state === "loading" &&
        (isFirstPage ? (
          firstPage
        ) : (
          <p role="status" className="mt-6">
            Loading programs…
          </p>
        ))}
      {index.state === "failed" && (
        <div role="alert" className="mt-6">
          <p>We couldn&apos;t load the programs. Check your connection.</p>
          <button
            type="button"
            onClick={() => {
              setIndex({ state: "loading" });
              setAttempt(attempt + 1);
            }}
            className="mt-3 rounded-lg bg-blue-700 px-4 py-2.5 font-semibold text-white hover:bg-blue-800"
          >
            Try again
          </button>
        </div>
      )}
      {index.state === "ready" && (
        <ExploreResults
          results={searchPrograms(index.programs, filters, index.today)}
          filters={filters}
          page={page}
        />
      )}
    </>
  );
}
