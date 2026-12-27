import type { Metadata } from "next";
import Link from "next/link";
import { repository } from "@/lib/data/repository";
import { buildSearchIndex } from "@/lib/data/search-index";
import { NOT_CONFIRMED, formatUsd } from "@/lib/format";
import { WAGE_SOURCE_PAGE, wagesFor } from "@/lib/wages";
import { Card, cardLinkClass } from "@/components/ui/card";
import { PageTitle } from "@/components/ui/section";
import { linkClass } from "@/components/ui/styles";

export const metadata: Metadata = {
  title: "Skilled trades",
  description:
    "What electricians, plumbers, carpenters, welders and HVAC technicians do, what they earn in New Jersey, and how to start.",
};

export default async function TradesPage() {
  const trades = Object.entries(await repository.getTrades());
  const wages = await repository.getOccupations();
  const programs = await buildSearchIndex(repository);

  return (
    <>
      <PageTitle path="trades">Skilled trades</PageTitle>
      <p className="mt-2 text-lg">
        A trade is a hands-on job you train for. Pick one to see what it pays in
        New Jersey and how to start.
      </p>
      <ul className="mt-6 space-y-4">
        {trades.map(([key, trade]) => {
          const pay = wagesFor(trade, wages)?.annualMedian ?? null;
          const count = programs.filter((p) => p.trades.some((t) => t.key === key)).length;
          return (
            <Card as="li" tappable key={key}>
              <h2 className="text-xl font-extrabold">
                <Link
                  href={`/trades/${key}`}
                  className={cardLinkClass}
                >
                  {trade.name}
                </Link>
              </h2>
              <p className="mt-1">{trade.work}</p>
              <ul className="mt-3 space-y-1 text-sm text-muted">
                <li>
                  Middle pay: {pay === null ? NOT_CONFIRMED : `${formatUsd(pay)} a year`}
                </li>
                <li>
                  {count} {count === 1 ? "program" : "programs"} on our site
                </li>
              </ul>
            </Card>
          );
        })}
      </ul>
      <p className="mt-6 text-sm">
        &ldquo;Middle pay&rdquo; means half of the people in that job in New Jersey
        earn more and half earn less. It isn&apos;t starting pay. From the{" "}
        <a href={WAGE_SOURCE_PAGE} className={linkClass}>
          U.S. Bureau of Labor Statistics
        </a>
        , May {wages.year}.
      </p>
    </>
  );
}
