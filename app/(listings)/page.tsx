import type { Metadata } from "next";
import { HomePage, type TradePay } from "@/components/home-page";
import { repository } from "@/lib/data/repository";
import { buildSearchIndex } from "@/lib/data/search-index";
import { SITE_NAME } from "@/lib/site";
import { wagesFor } from "@/lib/wages";

/** The trade whose pay is in the big tile: a key in data/reference/trades.json. */
const FEATURED_TRADE = "electrical";

export const metadata: Metadata = {
  title: { absolute: `Career training and pre-college programs in New Jersey | ${SITE_NAME}` },
};

export default async function Home() {
  return (
    <HomePage
      programs={await buildSearchIndex(repository)}
      pay={await featuredPay()}
      today={repository.today}
    />
  );
}

async function featuredPay(): Promise<TradePay | null> {
  const trade = (await repository.getTrades())[FEATURED_TRADE];
  const occupations = await repository.getOccupations();
  // The tile has room for one number, so the field must have only one job.
  const [wages, ...others] = trade ? wagesFor(trade, occupations) : [];
  if (!wages || others.length > 0 || wages.annualMedian === null) return null;
  return {
    href: `/career-training/${FEATURED_TRADE}/learn-more`,
    job: wages.title,
    annualMedian: wages.annualMedian,
    year: occupations.year,
    entry: wages.entry,
  };
}
