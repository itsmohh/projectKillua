import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TradeDetails } from "@/components/trade-details";
import { repository } from "@/lib/data/repository";
import { buildSearchIndex } from "@/lib/data/search-index";
import { wagesFor } from "@/lib/wages";

// Serve only finished pages, so an unknown address is a real 404 on first visit.
export const ensureStatic = "navigation";

export async function generateStaticParams() {
  return Object.keys(await repository.getTrades()).map((trade) => ({ trade }));
}

async function findTrade(key: string) {
  const trades = await repository.getTrades();
  return Object.hasOwn(trades, key) ? trades[key] : null;
}

export async function generateMetadata({
  params,
}: PageProps<"/trades/[trade]">): Promise<Metadata> {
  const trade = await findTrade((await params).trade);
  if (!trade) return { title: "Trade not found" };
  return {
    title: `${trade.name} in New Jersey`,
    description: `${trade.work} See the pay, the license rules and programs in New Jersey.`,
  };
}

export default async function TradePage({ params }: PageProps<"/trades/[trade]">) {
  const key = (await params).trade;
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
      license={(await repository.getLicenses())[key]}
      programs={programs.filter((p) => p.trades.some((t) => t.key === key))}
      today={repository.today}
    />
  );
}
