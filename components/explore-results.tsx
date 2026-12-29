import Link from "next/link";
import {
  NO_FILTERS,
  countFilters,
  exploreUrl,
  isConfirmedFit,
  paginate,
  searchFields,
  type Field,
  type Filters,
  type ProgramSummary,
  type Sort,
} from "@/lib/search";
import { buttonClass, linkClass } from "@/components/ui/styles";
import { ProgramRow } from "./program-row";

/** "Medical" fits a dozen fields, which is too many to be useful links. */
const SHOWN_FIELDS = 5;

/** The count, one page of programs, and page links. */
export function ExploreResults({
  results,
  filters,
  sort,
  page: requestedPage,
  fields = [],
  corrected = null,
  chosen,
  onChoose,
}: {
  results: ProgramSummary[];
  filters: Filters;
  sort: Sort;
  page: number;
  fields?: Field[];
  /** What we searched for instead, if the search looked misspelled. */
  corrected?: string | null;
  /** The program open in the panel, on wide screens. */
  chosen?: string;
  /** Opens one in the panel. Without it, links open the program's page. */
  onChoose?: (slug: string, event: React.MouseEvent<HTMLAnchorElement>) => void;
}) {
  const { items, page, pageCount } = paginate(results, requestedPage);
  const count = results.length;
  const confirmed = results.filter((p) => isConfirmedFit(p, filters)).length;
  // With an age, the ones that say they take you and the ones that don't say are separate lists.
  const lists =
    filters.age === ""
      ? [{ title: null, note: null, programs: items }]
      : [
          {
            title: `Open to age ${filters.age}`,
            note: "Check each one's other rules, like your grade or town.",
            programs: items.filter((p) => isConfirmedFit(p, filters)),
          },
          {
            title: filters.school === "" ? "Age not confirmed" : "Age or school rules not confirmed",
            note: "Ask before you apply.",
            programs: items.filter((p) => !isConfirmedFit(p, filters)),
          },
        ].filter(({ programs }) => programs.length > 0);
  const hasUnknownPrices = results.some((p) => p.priceUsd === null);
  const q = corrected ?? filters.q;
  const exactFields = searchFields(fields, q);
  const nearFields = exactFields.length > 0 || count > 0 ? exactFields : searchFields(fields, q, true);

  return (
    <>
      <p role="status" className="mt-4 text-muted lg:mt-0 lg:flex lg:min-h-11 lg:items-center lg:pr-52 lg:pl-7">
        {count === 0
          ? "No programs match."
          : countFilters(filters) > 0
            ? "Programs that match"
            : "All programs"}
        {pageCount > 1 && <span className="sr-only">, page {page}</span>}
      </p>
      {corrected !== null && (
        <p className="mt-1 lg:px-7">
          Nothing matches “{filters.q}”. Showing “{corrected}” instead.
        </p>
      )}
      {filters.age === "" && filters.school !== "" && count > confirmed && (
        <p className="mt-1 text-sm lg:px-7">
          {confirmed === 0
            ? "None of these post all their school rules."
            : "Programs that confirm you fit come first."}{" "}
          Ask {confirmed === 0 ? "" : "the others "}before you apply.
        </p>
      )}
      {sort === "price" && hasUnknownPrices && (
        <p className="mt-1 text-sm lg:px-7">
          Programs without a confirmed price are listed last.
        </p>
      )}
      {nearFields.length > 0 && nearFields.length <= SHOWN_FIELDS && (
        <p className="mt-2 flex flex-wrap items-center gap-x-5 lg:px-7">
          <span className="text-muted">Pay and how to start:</span>
          {nearFields.map(({ key, name }) => (
            <Link
              key={key}
              href={`/career-training/${key}/learn-more`}
              className={`${linkClass} inline-block py-2`}
            >
              {name}
            </Link>
          ))}
        </p>
      )}
      {count === 0 && <NothingFound filters={filters} />}

      {filters.age !== "" && count > 0 && confirmed === 0 && (
        <p className="mt-1 text-sm lg:px-7">None of these say they take age {filters.age}.</p>
      )}
      {count > 0 &&
        lists.map(({ title, note, programs }) => (
          <section key={title}>
            {title && (
              <div className="mt-8 first-of-type:mt-4 lg:px-7">
                <h2 className="text-xl font-semibold">{title}</h2>
                <p className="text-sm text-muted">{note}</p>
              </div>
            )}
            <ul className="mt-4 border-t border-line lg:mt-3">
              {programs.map((program) => (
                <li key={program.slug}>
                  <ProgramRow
                    program={program}
                    chosen={program.slug === chosen}
                    onChoose={onChoose && ((event) => onChoose(program.slug, event))}
                    heading={title ? "h3" : "h2"}
                  />
                </li>
              ))}
            </ul>
          </section>
        ))}

      {pageCount > 1 && (
        <nav aria-label="Pages" className="mt-6 grid grid-cols-[1fr_auto_1fr] items-center gap-3 lg:px-6">
          {page > 1 ? (
            <Link
              href={exploreUrl(filters, sort, page - 1)}
              className={`${buttonClass("secondary")} justify-self-start`}
            >
              Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="text-sm text-muted">
            Page {page}
          </span>
          {page < pageCount && (
            <Link
              href={exploreUrl(filters, sort, page + 1)}
              className={`${buttonClass("secondary")} justify-self-end`}
            >
              Next
            </Link>
          )}
        </nav>
      )}
    </>
  );
}

/** Ways out of an empty list. */
function NothingFound({ filters }: { filters: Filters }) {
  const hasFilters = countFilters({ ...filters, q: "" }) > 0;
  return (
    <div className="mt-4 rounded-card bg-sunken p-5">
      <p>
        {hasFilters
          ? "Try removing a filter. Your choices may be too narrow together."
          : "We may not list this yet. Try a job, a school or a town."}
      </p>
      <p className="mt-4 flex flex-wrap gap-3">
        {hasFilters && filters.q !== "" && (
          <Link href={exploreUrl({ ...NO_FILTERS, q: filters.q })} className={buttonClass()}>
            Search without filters
          </Link>
        )}
        <Link href="/explore" className={buttonClass("secondary")}>
          See all programs
        </Link>
        <Link href="/career-training" className={buttonClass("secondary")}>
          Browse career fields
        </Link>
      </p>
    </div>
  );
}
