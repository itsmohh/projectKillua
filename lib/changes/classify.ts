import { programSchema, providerSchema } from "../data/schema";

/** One change a person has to look at. */
export type Change = { what: string; before: string; after: string; sources: string[] };

export type FileChange = {
  /** From the top of the repo, like "data/programs/nj/example.json". */
  path: string;
  /** "code" files don't belong in an updater pull request at all. */
  kind: "routine" | "review" | "code";
  changes: Change[];
};

/** Only ever changed by scripts, and never shown as facts about a program. */
const ROUTINE_FILES =
  /^data\/(state\/(pages|schedule)\.json|reference\/occupations\.json|candidates\/(training-provider-results|scorecard)\/[^/]+\.json)$/;

/** Facts shown on the site. Only the days we checked them are routine. */
const REFERENCE_FACTS = /^data\/reference\/(licenses|aid)\.json$/;

type Json = Record<string, unknown>;

/** A removed date still counts as a change. */
const withoutDates = (json: string) =>
  JSON.stringify(JSON.parse(json), (key, value) =>
    ["lastVerified", "retrievedAt"].includes(key) && value !== null ? "date" : value,
  );

/**
 * Decides whether a change needs the owner. It's routine only if it's on the
 * short list in CLAUDE.md, rule 10. Anything we don't recognize needs a person.
 * `before` and `after` are the file's text, or null if there's no file.
 */
export function classifyFile(
  path: string,
  before: string | null,
  after: string | null,
): FileChange {
  if (!path.startsWith("data/")) return { path, kind: "code", changes: [] };
  if (ROUTINE_FILES.test(path) && after !== null) return { path, kind: "routine", changes: [] };

  const review = (what: string, was = "", now = ""): FileChange => ({
    path,
    kind: "review",
    changes: [{ what, before: was, after: now, sources: [] }],
  });
  if (REFERENCE_FACTS.test(path) && before !== null && after !== null) {
    if (withoutDates(before) === withoutDates(after)) return { path, kind: "routine", changes: [] };
  }
  const kind = path.match(/^data\/(programs|providers)\//)?.[1];
  if (!kind) return review(after === null ? "File deleted" : "File changed");
  if (before === null) return review(kind === "programs" ? "New program" : "New provider");
  if (after === null) return review("File deleted. Listings should be archived instead");

  const schema = kind === "programs" ? programSchema : providerSchema;
  const parse = (text: string) => schema.safeParse(JSON.parse(text));
  const [old, next] = [parse(before), parse(after)];
  if (!old.success || !next.success) return review("The file doesn't match our schema");

  const changes = compareListings(old.data as Json, next.data as Json);
  return { path, kind: changes.length > 0 ? "review" : "routine", changes };
}

function compareListings(before: Json, after: Json): Change[] {
  const [old, next] = [flatten(before), flatten(after)];
  const sources = (field: string) => [
    ...new Set(
      (after.sources as Json[])
        .filter((source) => (source.supports as string[]).includes(field))
        .map((source) => String(source.url ?? source.answeredBy)),
    ),
  ];

  const changes: Change[] = [];
  for (const field of new Set([...old.keys(), ...next.keys()])) {
    const [was, now] = [old.get(field), next.get(field)];
    if (show(was) === show(now) || isRoutine(field, was, now)) continue;
    changes.push({ what: field, before: show(was), after: show(now), sources: sources(field) });
  }

  // A fact's proof changing matters even when the fact itself stays the same.
  const [oldSources, newSources] = [sourceKeys(before), sourceKeys(after)];
  const gone = oldSources.filter((key) => !newSources.includes(key));
  const added = newSources.filter((key) => !oldSources.includes(key));
  if (gone.length + added.length > 0) {
    const words = (keys: string[]) =>
      keys
        .map((key) => JSON.parse(key))
        .map((source) => `“${source.excerpt ?? source.quote ?? source.apiRecordId}”`)
        .join(" ");
    changes.push({
      what: "Source wording",
      before: words(gone),
      after: words(added),
      sources: [
        ...new Set(added.map((key) => JSON.parse(key)).map((s) => String(s.url ?? s.answeredBy))),
      ],
    });
  }
  return changes;
}

function isRoutine(field: string, before: unknown, after: unknown) {
  if (field === "lastVerified" || field.startsWith("freshness")) return after !== null;
  // Wording changes. validate:data and verify still check their numbers.
  if (field === "summary" || field === "description") return Boolean(before && after);
  if (field === "howToApply.url" || field === "website") return sameSite(before, after);
  return false;
}

function sameSite(before: unknown, after: unknown) {
  if (typeof before !== "string" || typeof after !== "string") return false;
  return site(before) === site(after);
}

const site = (url: string) => new URL(url).host.replace(/^www\./, "");

/** Every field but the sources, by path. Offerings go by id, like in facts.ts. */
function flatten(value: Json, prefix = ""): Map<string, unknown> {
  const fields = new Map<string, unknown>();
  for (const [key, item] of Object.entries(value)) {
    if (prefix === "" && key === "sources") continue;
    const nested =
      prefix === "" && key === "offerings"
        ? Object.fromEntries((item as Json[]).map((offering) => [offering.id, offering]))
        : item;
    if (nested !== null && typeof nested === "object" && !Array.isArray(nested)) {
      for (const [path, inner] of flatten(nested as Json, `${prefix}${key}.`)) {
        fields.set(path, inner);
      }
    } else {
      fields.set(prefix + key, nested);
    }
  }
  return fields;
}

/** A source without its date, and with only the site from its address. */
function sourceKeys(listing: Json) {
  return (listing.sources as Json[]).map((source) =>
    JSON.stringify({
      ...source,
      retrievedAt: undefined,
      ...(typeof source.url === "string" && { url: site(source.url) }),
    }),
  );
}

function show(value: unknown): string {
  if (value === null || value === undefined) return "not confirmed";
  return typeof value === "string" ? value : JSON.stringify(value);
}

/** The review items for a pull request, in Markdown. */
export function reviewList(files: FileChange[]) {
  const cell = (text: string) => text.replace(/\|/g, "\\|").replace(/\s+/g, " ") || "–";
  return files
    .filter(({ kind }) => kind === "review")
    .map(({ path, changes }) =>
      [
        `### ${path.split("/").at(-1)!.replace(/\.json$/, "")}`,
        "",
        "| What | Before | After | Source |",
        "|---|---|---|---|",
        ...changes.map(
          ({ what, before, after, sources }) =>
            `| ${cell(what)} | ${cell(before)} | ${cell(after)} | ${cell(sources.join(" "))} |`,
        ),
      ].join("\n"),
    )
    .join("\n\n");
}
