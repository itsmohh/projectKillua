import type { Metadata } from "next";
import { Suspense } from "react";
import { ExploreResults } from "@/components/explore-results";
import { Explorer } from "@/components/explorer";
import { FilterForm } from "@/components/filter-form";
import { repository } from "@/lib/data/repository";
import { buildSearchIndex } from "@/lib/data/search-index";
import { NO_FILTERS, filterOptions } from "@/lib/search";
import { PageTitle } from "@/components/ui/section";

export const metadata: Metadata = {
  title: "Explore programs",
  description:
    "Pre-college programs, trade schools and apprenticeships in New Jersey.",
};

export default async function ExplorePage() {
  const programs = await buildSearchIndex(repository);
  const options = filterOptions(programs);
  const firstPage = (
    <ExploreResults results={programs} filters={NO_FILTERS} page={1} />
  );

  return (
    <>
      <PageTitle>Explore programs</PageTitle>
      <p className="mt-2 text-lg">
        Find your next step after high school in New Jersey.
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
            <>
              <FilterForm filters={NO_FILTERS} options={options} />
              {firstPage}
            </>
          }
        >
          <Explorer options={options} firstPage={firstPage} />
        </Suspense>
      )}
    </>
  );
}
