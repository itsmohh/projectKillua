import type { Metadata } from "next";
import Link from "next/link";
import { FIELD_GROUPS } from "@/lib/data/reference";
import { repository } from "@/lib/data/repository";
import { buildSearchIndex } from "@/lib/data/search-index";
import { describeEntry } from "@/lib/entry-education";
import { NOT_CONFIRMED, formatUsd } from "@/lib/format";
import { WAGE_SOURCE_PAGE, wagesFor } from "@/lib/wages";
import { Card, cardLinkClass } from "@/components/ui/card";
import { PageTitle, Section } from "@/components/ui/section";
import { linkClass } from "@/components/ui/styles";

export const metadata: Metadata = {
  title: "Career training",
  description:
    "What people in each job do, what they earn in New Jersey, and how to start.",
};

export default async function TradesPage() {
  const fields = Object.entries(await repository.getTrades());
  const wages = await repository.getOccupations();
  const programs = await buildSearchIndex(repository);

  return (
    <div data-wide>
      <PageTitle>Career training</PageTitle>
      <p className="mt-2 text-lg">
        Compare the pay, education, license rules and training for each field in New Jersey.
      </p>
      {Object.entries(FIELD_GROUPS).map(([group, title]) => (
        <Section key={group} title={title}>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {fields
              .filter(([, field]) => field.group === group)
              .map(([key, field]) => {
                const job = wagesFor(field, wages);
                const pay = job?.annualMedian ?? null;
                const count = programs.filter((p) => p.trades.some((t) => t.key === key)).length;
                return (
                  <Card as="li" tappable key={key}>
                    <h3 className="text-lg font-semibold">
                      <Link href={`/career-training/${key}`} className={cardLinkClass}>
                        {field.name}
                      </Link>
                    </h3>
                    <p className="mt-1 text-muted">{field.work}</p>
                    <ul className="mt-3 space-y-1 text-sm">
                      <li>
                        Median pay: {pay === null ? NOT_CONFIRMED : `${formatUsd(pay)} a year`}
                      </li>
                      <li>
                        Typical education: {job ? describeEntry(job.entry).label : NOT_CONFIRMED}
                      </li>
                      <li>
                        {count} {count === 1 ? "program" : "programs"} listed
                      </li>
                    </ul>
                  </Card>
                );
              })}
          </ul>
        </Section>
      ))}
      <p className="mt-12 text-sm">
        Median pay means half of workers in that job in New Jersey earn more and
        half earn less. It is not starting pay. Source:{" "}
        <a href={WAGE_SOURCE_PAGE} className={linkClass}>
          U.S. Bureau of Labor Statistics
        </a>
        , May {wages.year}.
      </p>
      <p className="mt-2 text-sm">
        Typical education is what people usually need to start in that job. Some
        jobs also need work experience, longer training or a license. Source:{" "}
        <a href={wages.educationSourceUrl} className={linkClass}>
          U.S. Bureau of Labor Statistics
        </a>
        , {wages.educationYear}.
      </p>
    </div>
  );
}
