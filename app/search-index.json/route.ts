import { repository } from "@/lib/data/repository";
import { buildSearchIndex } from "@/lib/data/search-index";

/** Generated once per build. /explore downloads it and filters in the browser. */
export async function GET() {
  return Response.json(await buildSearchIndex(repository));
}
