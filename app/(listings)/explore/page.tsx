import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ExploreResults } from "@/components/explore-results";
import { Explorer } from "@/components/explorer";
import { FilterForm } from "@/components/filter-form";
import { linkClass } from "@/components/ui/styles";
import { repository } from "@/lib/data/repository";
import { buildSearchIndex } from "@/lib/data/search-index";
import { DEFAULT_SORT, NO_FILTERS, filterOptions, sortPrograms } from "@/lib/search";

export const metadata: Metadata = {
  title: "Explore programs",
  description:
    "Pre-college programs, career training and apprenticeships in New Jersey.",
};

export default async function ExplorePage() {
  const programs = await buildSearchIndex(repository);
  const options = filterOptions(programs);
  const fields = Object.entries(await repository.getTrades()).map(([key, { name, group }]) => ({
    key,
    name,
    group,
  }));
  const firstPage = (
    <ExploreResults
      results={sortPrograms(programs, DEFAULT_SORT, repository.today)}
      filters={NO_FILTERS}
      sort={DEFAULT_SORT}
      page={1}
    />
  );

  return (
    <div data-wide>
      <h1 className="headline text-2xl lg:-mt-6 lg:text-3xl">Explore programs</h1>
      <p className="mt-2 text-muted">
        Find programs you can apply to. Still choosing a career?{" "}
        <Link href="/career-training" className={linkClass}>
          Compare careers
        </Link>
      </p>
      {programs.length === 0 ? (
        <p className="mt-8">
          No programs yet. We&apos;re checking our first ones now, so please come
          back soon.
        </p>
      ) : (
        // The built page holds the first page of programs. The browser takes
        // over from there, because only it knows the filters in the URL.
        <Suspense
          fallback={
            <FilterForm filters={NO_FILTERS} sort={DEFAULT_SORT} options={options}>
              {firstPage}
            </FilterForm>
          }
        >
          <Explorer options={options} fields={fields} firstPage={firstPage} />
        </Suspense>
      )}
    </div>
  );
}
