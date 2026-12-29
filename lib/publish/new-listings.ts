import path from "node:path";
import type { ChangedFile } from "../changes/git";
import { readDataFiles } from "../data/files";
import { programSchema, providerSchema } from "../data/schema";
import { readUniverse } from "../data/universe";
import { reviewSchema } from "./review";
import type { NewListing, Site } from "./rules";

const FILE = /^data\/(programs|providers|reviews)\/(?:[a-z]{2}\/)?([a-z0-9-]+)\.json$/;

export type NewListingFiles = NewListing & {
  /** The files it's made of. */
  paths: string[];
};

/**
 * The new listings among some changed files, and what we have without them.
 * `rest` is every file that isn't part of one. `inPlace` means the changed files
 * are in `dataDir` too, so they don't count as something we already have.
 */
export function newListings(
  files: ChangedFile[],
  dataDir: string,
  inPlace: boolean,
  universe = readUniverse(path.join(dataDir, "universe")),
) {
  const added = { programs: new Map<string, ChangedFile>(), providers: new Map<string, ChangedFile>() };
  const reviews = new Map<string, ChangedFile>();
  for (const file of files) {
    const [, kind, slug] = file.path.match(FILE) ?? [];
    if (!slug || file.after === null) continue;
    if (kind === "reviews") reviews.set(slug, file);
    else if (file.before === null) added[kind as "programs" | "providers"].set(slug, file);
  }

  const saved = (folder: "programs" | "providers") =>
    readDataFiles(dataDir, folder).filter(({ slug }) => !inPlace || !added[folder].has(slug));
  const site: Site = {
    universe,
    programs: saved("programs").map((file) => programSchema.parse(JSON.parse(file.text))),
    providers: saved("providers").map((file) => providerSchema.parse(JSON.parse(file.text))),
  };

  const listings = [...added.programs].flatMap(([slug, file]): NewListingFiles[] => {
    const program = programSchema.safeParse(JSON.parse(file.after!));
    if (!program.success || program.data.slug !== slug) return [];
    const providerFile = added.providers.get(program.data.providerSlug);
    const newProvider = providerFile && providerSchema.safeParse(JSON.parse(providerFile.after!));
    const reviewFile = reviews.get(slug);
    const review = reviewFile && reviewSchema.safeParse(JSON.parse(reviewFile.after!));
    return [
      {
        program: program.data,
        programText: file.after!,
        provider: newProvider
          ? (newProvider.data ?? null)
          : (site.providers.find((provider) => provider.slug === program.data.providerSlug) ?? null),
        newProviderText: providerFile?.after ?? null,
        review: review?.data?.listing === slug ? review.data : null,
        paths: [file, providerFile, reviewFile].flatMap((part) => part?.path ?? []),
      },
    ];
  });
  const used = new Set(listings.flatMap(({ paths }) => paths));
  return { listings, site, rest: files.filter((file) => !used.has(file.path)) };
}
