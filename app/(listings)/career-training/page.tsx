import type { Metadata } from "next";
import Link from "next/link";
import { FIELD_GROUPS } from "@/lib/data/reference";
import { repository } from "@/lib/data/repository";
import { buildSearchIndex } from "@/lib/data/search-index";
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
    <>
      <PageTitle path="trades">Career training</PageTitle>
      <p className="mt-2 text-lg">
        Compare the pay, license rules and training for each field in New Jersey.
      </p>
      {Object.entries(FIELD_GROUPS).map(([group, title]) => (
        <Section key={group} title={title}>
          <ul className="grid gap-4 sm:grid-cols-2">
            {fields
              .filter(([, field]) => field.group === group)
              .map(([key, field]) => {
                const pay = wagesFor(field, wages)?.annualMedian ?? null;
                const count = programs.filter((p) => p.trades.some((t) => t.key === key)).length;
                return (
                  <Card as="li" tappable key={key}>
                    <h3 className="text-xl font-extrabold">
                      <Link href={`/career-training/${key}`} className={cardLinkClass}>
                        {field.name}
                      </Link>
                    </h3>
                    <p className="mt-1">{field.work}</p>
                    <ul className="mt-3 space-y-1 text-sm text-muted">
                      <li>
                        Median pay: {pay === null ? NOT_CONFIRMED : `${formatUsd(pay)} a year`}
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
    </>
  );
}
