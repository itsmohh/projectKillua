import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { sourceSchema } from "../data/schema";

const text = z.string().trim().min(1);

/** What the reviewer answers besides the facts. Every one has to be yes. */
const answers = {
  /** The pages are about this program, at this provider and campus. */
  rightProgram: z.boolean(),
  /** It's in New Jersey, someone aged 14–21 can join, and it's in the right category and field. */
  relevant: z.boolean(),
  /** The pages say or show it still runs. */
  stillOffered: z.boolean(),
  /** Our summary and description say nothing the pages don't. */
  wording: z.boolean(),
  /** The provider's name, website and place are right. */
  provider: z.boolean(),
  /** We don't already list it under another name. */
  notDuplicate: z.boolean(),
};

/**
 * data/reviews/<slug>.json: a second reading of a new listing, by a separate
 * task that never saw how the first one got its facts.
 */
export const reviewSchema = z
  .strictObject({
    listing: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
    /** A code for the exact text that was reviewed. Any edit after that needs a new review. */
    reviewed: z.string().regex(/^[0-9a-f]{64}$/),
    reviewedOn: z.iso.date(),
    agrees: z.boolean(),
    answers: z.strictObject(answers),
    /** Where the reviewer found each fact, in the listing's own format. */
    sources: z.array(sourceSchema),
    /** What didn't match, for the owner. */
    problems: z.array(text),
  })
  .refine(({ agrees, answers, problems }) => !agrees || (problems.length === 0 && Object.values(answers).every(Boolean)), {
    message: "It can't agree with a problem or a \"no\"",
  })
  .refine(({ agrees, problems }) => agrees || problems.length > 0, { message: "Say what didn't match" });
export type Review = z.infer<typeof reviewSchema>;

/** The code for a listing's text, and its provider's if that's new too. */
export const reviewCode = (program: string, newProvider: string | null) =>
  createHash("sha256")
    .update(JSON.stringify([program, newProvider]))
    .digest("hex");

export function readReviews(dataDir: string): Map<string, Review> {
  const folder = path.join(dataDir, "reviews");
  if (!existsSync(folder)) return new Map();
  return new Map(
    readdirSync(folder)
      .filter((name) => name.endsWith(".json"))
      .map((name) => {
        const review = reviewSchema.parse(JSON.parse(readFileSync(path.join(folder, name), "utf8")));
        if (`${review.listing}.json` !== name) throw new Error(`reviews/${name}: listing must match the file name`);
        return [review.listing, review];
      }),
  );
}
