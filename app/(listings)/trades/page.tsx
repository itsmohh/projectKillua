import type { Metadata } from "next";
import Link from "next/link";
import { repository } from "@/lib/data/repository";
import { buildSearchIndex } from "@/lib/data/search-index";
import { NOT_CONFIRMED, formatUsd } from "@/lib/format";
import { WAGE_SOURCE_PAGE, wagesFor } from "@/lib/wages";

export const metadata: Metadata = {
  title: "Skilled trades",
  description:
    "What electricians, plumbers, carpenters, welders and HVAC technicians do, what they earn in New Jersey, and how to start.",
};

const linkClass =
  "text-blue-700 underline underline-offset-4 dark:text-blue-400";

export default async function TradesPage() {
  const trades = Object.entries(await repository.getTrades());
  const wages = await repository.getOccupations();
  const programs = await buildSearchIndex(repository);

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Skilled trades</h1>
      <p className="mt-2 text-lg">
        A trade is a hands-on job you train for. Pick one to see what it pays in
        New Jersey and how to start.
      </p>
      <ul className="mt-6 space-y-4">
        {trades.map(([key, trade]) => {
          const pay = wagesFor(trade, wages)?.annualMedian ?? null;
          const count = programs.filter((p) => p.trades.some((t) => t.key === key)).length;
          return (
            <li
              key={key}
              className="relative rounded-xl border border-zinc-300 p-4 focus-within:border-blue-700 hover:border-blue-700 dark:border-zinc-700 dark:focus-within:border-blue-400 dark:hover:border-blue-400"
            >
              <h2 className="text-lg font-semibold">
                <Link
                  href={`/trades/${key}`}
                  className="after:absolute after:inset-0 after:rounded-xl"
                >
                  {trade.name}
                </Link>
              </h2>
              <p className="mt-1">{trade.work}</p>
              <ul className="mt-3 space-y-1 text-sm text-zinc-700 dark:text-zinc-300">
                <li>
                  Middle pay: {pay === null ? NOT_CONFIRMED : `${formatUsd(pay)} a year`}
                </li>
                <li>
                  {count} {count === 1 ? "program" : "programs"} on our site
                </li>
              </ul>
            </li>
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
