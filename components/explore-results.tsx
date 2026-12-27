import Link from "next/link";
import { exploreUrl, paginate, type Filters, type ProgramSummary, type Sort } from "@/lib/search";
import { buttonClass } from "@/components/ui/styles";
import { ProgramCard } from "./program-card";

/** The count, one page of cards, and page links. */
export function ExploreResults({
  results,
  filters,
  sort,
  page: requestedPage,
}: {
  results: ProgramSummary[];
  filters: Filters;
  sort: Sort;
  page: number;
}) {
  const { items, page, pageCount } = paginate(results, requestedPage);
  const count = results.length;
  const unknownAges = results.filter((p) => p.minAge === null && p.maxAge === null).length;
  const unknownPrices = results.filter((p) => p.priceUsd === null).length;

  return (
    <>
      <p role="status" className="mt-4 text-muted">
        {count === 0
          ? "No programs match."
          : `${count} ${count === 1 ? "program" : "programs"}`}
        {pageCount > 1 && ` · Page ${page} of ${pageCount}`}
      </p>
      {count === 0 && <p className="mt-2">Try removing a filter or searching for something else.</p>}
      {filters.age !== "" && unknownAges > 0 && (
        <p className="mt-1 text-sm">
          Age requirements aren&apos;t confirmed for {unknownAges} of these programs.
          Check the program&apos;s website before you apply.
        </p>
      )}
      {sort === "price" && unknownPrices > 0 && (
        <p className="mt-1 text-sm">
          Programs without a confirmed price ({unknownPrices}) are listed last.
        </p>
      )}

      <ul className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {items.map((program) => (
          <li key={program.slug}>
            <ProgramCard program={program} />
          </li>
        ))}
      </ul>

      {pageCount > 1 && (
        <nav aria-label="Pages" className="mt-8 flex justify-between">
          {page > 1 ? (
            <Link href={exploreUrl(filters, sort, page - 1)} className={buttonClass("secondary")}>
              Previous
            </Link>
          ) : (
            <span />
          )}
          {page < pageCount && (
            <Link href={exploreUrl(filters, sort, page + 1)} className={buttonClass("secondary")}>
              Next
            </Link>
          )}
        </nav>
      )}
    </>
  );
}
