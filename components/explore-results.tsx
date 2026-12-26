import Link from "next/link";
import {
  NO_FILTERS,
  countFilters,
  exploreUrl,
  paginate,
  type Filters,
  type ProgramSummary,
} from "@/lib/search";
import { ProgramCard } from "./program-card";

const linkClass =
  "text-blue-700 underline underline-offset-4 dark:text-blue-400";

/** The count, one page of cards, and page links. */
export function ExploreResults({
  results,
  filters,
  page: requestedPage,
}: {
  results: ProgramSummary[];
  filters: Filters;
  page: number;
}) {
  const { items, page, pageCount } = paginate(results, requestedPage);
  const count = results.length;

  return (
    <>
      <div className="mt-6 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p role="status">
          {count === 0
            ? "No programs match."
            : `${count} ${count === 1 ? "program" : "programs"}`}
          {pageCount > 1 && ` · Page ${page} of ${pageCount}`}
        </p>
        {countFilters(filters) > 0 && (
          <Link href={exploreUrl(NO_FILTERS)} scroll={false} className={linkClass}>
            Clear all
          </Link>
        )}
      </div>
      {count === 0 && <p className="mt-2">Try removing a filter or two.</p>}
      {filters.age !== "" && count > 0 && (
        <p className="mt-2 text-sm">
          This includes programs whose age rules aren&apos;t confirmed yet. Check
          with them before you apply.
        </p>
      )}

      <ul className="mt-4 space-y-4">
        {items.map((program) => (
          <li key={program.slug}>
            <ProgramCard program={program} />
          </li>
        ))}
      </ul>

      {pageCount > 1 && (
        <nav aria-label="Pages" className="mt-8 flex justify-between">
          {page > 1 ? (
            <Link href={exploreUrl(filters, page - 1)} className={`${linkClass} py-2`}>
              Previous page
            </Link>
          ) : (
            <span />
          )}
          {page < pageCount && (
            <Link href={exploreUrl(filters, page + 1)} className={`${linkClass} py-2`}>
              Next page
            </Link>
          )}
        </nav>
      )}
    </>
  );
}
