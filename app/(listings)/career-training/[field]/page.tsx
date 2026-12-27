import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TradeDetails } from "@/components/trade-details";
import { repository } from "@/lib/data/repository";
import { buildSearchIndex } from "@/lib/data/search-index";
import { DEFAULT_SORT, sortPrograms } from "@/lib/search";
import { wagesFor } from "@/lib/wages";

// Serve only finished pages, so an unknown address is a real 404 on first visit.
export const ensureStatic = "navigation";

export async function generateStaticParams() {
  return Object.keys(await repository.getTrades()).map((field) => ({ field }));
}

async function findTrade(key: string) {
  const trades = await repository.getTrades();
  return Object.hasOwn(trades, key) ? trades[key] : null;
}

export async function generateMetadata({
  params,
}: PageProps<"/career-training/[field]">): Promise<Metadata> {
  const trade = await findTrade((await params).field);
  if (!trade) return { title: "Career field not found" };
  return {
    title: `${trade.name} in New Jersey`,
    description: `${trade.work} See the pay, how to start, and programs in New Jersey.`,
  };
}

export default async function TradePage({ params }: PageProps<"/career-training/[field]">) {
  const key = (await params).field;
  const trade = await findTrade(key);
  if (!trade) notFound();

  const occupations = await repository.getOccupations();
  const programs = await buildSearchIndex(repository);
  return (
    <TradeDetails
      tradeKey={key}
      trade={trade}
      wages={wagesFor(trade, occupations)}
      wageYear={occupations.year}
      educationSource={{ url: occupations.educationSourceUrl, year: occupations.educationYear }}
      license={(await repository.getLicenses())[key]}
      programs={sortPrograms(
        programs.filter((p) => p.trades.some((t) => t.key === key)),
        DEFAULT_SORT,
        repository.today,
      )}
      today={repository.today}
    />
  );
}
