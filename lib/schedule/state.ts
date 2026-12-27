import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { forceCheckSchema, type Program, type Provider } from "../data/schema";

const date = z.iso.date();
const text = z.string().min(1);

/** data/state/pages.json: what we saw last time, by address. */
const pageStateSchema = z.strictObject({
  checkedOn: date,
  /** Changes when the page's words change. Null if we only need its link to work. */
  fingerprint: text.nullable(),
  etag: text.nullable(),
  lastModified: text.nullable(),
  /** What went wrong last time, and how many checks in a row have failed. */
  problem: text.nullable(),
  failures: z.int().nonnegative(),
  /** True when the site says the page doesn't exist. */
  broken: z.boolean(),
});

/** A listing someone needs to read again, because a script can't settle it. */
const queueItemSchema = z.strictObject({
  /** A program's or provider's slug. */
  listing: text,
  reasons: z.array(text).min(1),
  since: date,
  /** The listing's lastVerified when it joined. It's done once that changes. */
  lastVerified: date.nullable(),
});

/** data/state/schedule.json */
const scheduleSchema = z.strictObject({
  lastRun: date.nullable(),
  queue: z.array(queueItemSchema),
  /** Each program's facts in short form, and the day they last changed. */
  facts: z.record(text, z.strictObject({ fingerprint: text, changedOn: date.nullable() })),
});

export type PageState = z.infer<typeof pageStateSchema>;
export type QueueItem = z.infer<typeof queueItemSchema>;
export type State = {
  pages: Record<string, PageState>;
  schedule: z.infer<typeof scheduleSchema>;
  forced: z.infer<typeof forceCheckSchema>;
};

export function readState(dataDir: string): State {
  const read = <T>(name: string, schema: z.ZodType<T>, empty: T): T => {
    const file = path.join(dataDir, "state", name);
    return existsSync(file) ? schema.parse(JSON.parse(readFileSync(file, "utf8"))) : empty;
  };
  return {
    pages: read("pages.json", z.record(text, pageStateSchema), {}),
    schedule: read("schedule.json", scheduleSchema, { lastRun: null, queue: [], facts: {} }),
    forced: read("force-check.json", forceCheckSchema, []),
  };
}

export function writeState(dataDir: string, { pages, schedule, forced }: State) {
  const write = (name: string, value: unknown) =>
    writeFileSync(path.join(dataDir, "state", name), `${JSON.stringify(value, null, 2)}\n`);
  mkdirSync(path.join(dataDir, "state"), { recursive: true });
  // Sorted, so a pull request shows only what changed.
  write("pages.json", sorted(pages));
  write("schedule.json", { ...schedule, facts: sorted(schedule.facts) });
  write("force-check.json", forced);
}

function sorted<T>(record: Record<string, T>) {
  return Object.fromEntries(Object.entries(record).sort(([a], [b]) => (a < b ? -1 : 1)));
}

export function fingerprint(value: string) {
  return createHash("sha256").update(value).digest("hex").slice(0, 16);
}

/**
 * Someone has read this listing again since it joined the queue. The scheduler
 * never changes lastVerified on a queued listing, so only `verify --write` can.
 *
 * This looks at the listing itself, not at a "done" mark. If a correction is
 * still waiting in an unmerged pull request, the listing stays in the queue and
 * its old facts are never marked as checked.
 */
export function isDone(item: QueueItem, listing: Program | Provider | undefined) {
  return (
    !listing ||
    ("status" in listing && listing.status === "archived") ||
    listing.lastVerified !== item.lastVerified
  );
}
