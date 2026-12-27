import type { Metadata } from "next";
import { HomePage } from "@/components/home-page";
import { repository } from "@/lib/data/repository";
import { buildSearchIndex } from "@/lib/data/search-index";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: { absolute: `Trade training and pre-college programs in New Jersey | ${SITE_NAME}` },
};

export default async function Home() {
  return (
    <HomePage programs={await buildSearchIndex(repository)} today={repository.today} />
  );
}
