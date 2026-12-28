"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { todayInNewJersey } from "@/lib/data/dates";
import {
  DEFAULT_SORT,
  NO_FILTERS,
  confirmedFirst,
  correctSearch,
  countFilters,
  exploreUrl,
  paginate,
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
import { PANEL_ID, ProgramPanel } from "./program-panel";
import { buttonClass } from "@/components/ui/styles";

type Index =
  | { state: "loading" }
  | { state: "failed" }
  | { state: "ready"; programs: ProgramSummary[]; today: string };

const WIDE = "(min-width: 64rem)";

/** Whether there's room for the panel. The same width as Tailwind's `lg`. */
function useIsWide() {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(WIDE);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia(WIDE).matches,
    () => false,
  );
}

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
  const isWide = useIsWide();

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

  // The program in the URL, or else the first one in the list.
  const shown = results ? paginate(results, page).items : [];
  const chosen = isWide
    ? (shown.find(({ slug }) => slug === params.get("program")) ?? shown[0])
    : undefined;
  const choose = (slug: string, event: React.MouseEvent<HTMLAnchorElement>) => {
    // Leave "open in a new tab" alone.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const url = new URL(exploreUrl(filters, sort, page), window.location.origin);
    url.searchParams.set("program", slug);
    // Replaces the address, so Back leaves the page and doesn't step through every program.
    window.history.replaceState(null, "", url);
    // From a keyboard, go to the program. A click from a keyboard has no position.
    if (event.detail === 0) document.getElementById(PANEL_ID)?.focus();
  };

  return (
    <FilterForm
      panel={
        index.state === "ready" && chosen ? (
          <ProgramPanel chosen={chosen} programs={index.programs} today={index.today} />
        ) : undefined
      }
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
          chosen={chosen?.slug}
          onChoose={isWide ? choose : undefined}
        />
      )}
    </FilterForm>
  );
}
