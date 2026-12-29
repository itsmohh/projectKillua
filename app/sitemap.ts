import type { MetadataRoute } from "next";
import { repository } from "@/lib/data/repository";
import { SITE_URL } from "@/lib/site";

const PAGES = [
  "/",
  "/explore",
  "/career-training",
  "/apprenticeships",
  "/working-under-18",
  "/paying-for-it",
  "/report",
  "/privacy",
];

/** Every page search engines should know about. Drafts are never in here. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const trades = Object.keys(await repository.getTrades());
  const programs = await repository.listPrograms();
  return [
    ...PAGES,
    ...trades.flatMap((trade) => [`/career-training/${trade}`, `/career-training/${trade}/learn-more`]),
    ...programs.map(({ slug }) => `/programs/${slug}`),
  ].map((page) => ({ url: new URL(page, SITE_URL).href }));
}
