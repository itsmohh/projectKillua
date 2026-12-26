import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { z } from "zod";
import { cipCode, socCode } from "./reference";

/**
 * Programs found by the ingest scripts that might be worth listing. They're
 * leads for a person or the updater to check, and are never shown on the site.
 */
export const CANDIDATES_DIR = path.join(process.cwd(), "data", "candidates");

export const CANDIDATE_SOURCES = ["training-provider-results", "scorecard"] as const;
export type CandidateSource = (typeof CANDIDATE_SOURCES)[number];

const text = z.string().trim().min(1);

/**
 * How a program was matched to a trade: by the job it trains for ("soc") or by
 * its program code ("cip"). With "cip" alone, a wrong match is more likely.
 */
const matchedBy = z.enum(["soc", "cip"]);

export const candidateSchema = z
  .strictObject({
    id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
    source: z.enum(CANDIDATE_SOURCES),
    /**
     * True when nothing here may be used as a listing's source, so every fact
     * has to be found on the provider's own site.
     */
    discoveryOnly: z.boolean(),
    title: text,
    /** Each trade, and which codes matched it. */
    trades: z
      .record(text, z.array(matchedBy).min(1))
      .refine((trades) => Object.keys(trades).length > 0),
    /** Scorecard groups programs by the first four digits of the CIP code. */
    codes: z.strictObject({
      cip: z.array(cipCode),
      cipFamily: z.array(z.string().regex(/^\d{2}\.\d{2}$/)),
      soc: z.array(socCode),
    }),
    credential: text.nullable(),
    /** Awards given in the latest year reported. Zero may mean it's inactive. */
    recentAwards: z.int().nonnegative().nullable(),
    provider: z.strictObject({
      name: text,
      city: text.nullable(),
      state: z.string().regex(/^[A-Z]{2}$/),
      zip: text.nullable(),
      website: z.url({ protocol: /^https?$/ }).nullable(),
      ipedsUnitId: text.nullable(),
    }),
    record: z.strictObject({
      url: z.url({ protocol: /^https$/ }),
      sourceType: z.enum(["api", "dataset"]),
      recordId: text,
      retrievedAt: z.iso.date(),
    }),
  })
  .refine((c) => c.source !== "training-provider-results" || c.discoveryOnly, {
    path: ["discoveryOnly"],
    message: "TrainingProviderResults.gov is for discovery only",
  });

export type Candidate = z.infer<typeof candidateSchema>;

const about = { provider: text, city: text, decidedOn: z.iso.date() };

/** What a person decided about candidates, so nobody has to check them twice. */
const decisionsSchema = z.strictObject({
  /** Not worth listing. Without a trade, it covers everything they offer. */
  exclude: z.array(
    z.strictObject({ ...about, trade: text.optional(), reason: text }),
  ),
  /** Providers with no federal school ID, checked by hand. */
  notDuplicates: z.array(z.strictObject(about)),
});

export type Decisions = z.infer<typeof decisionsSchema>;

export function readDecisions(dir = CANDIDATES_DIR): Decisions {
  const file = path.join(dir, "decisions.json");
  if (!existsSync(file)) return { exclude: [], notDuplicates: [] };
  return decisionsSchema.parse(JSON.parse(readFileSync(file, "utf8")));
}

export function readCandidates(dir = CANDIDATES_DIR): Candidate[] {
  return candidateFiles(dir).map(({ file }) =>
    candidateSchema.parse(JSON.parse(readFileSync(file, "utf8"))),
  );
}

/** Problems with the candidate files, as messages. */
export function checkCandidates(dir = CANDIDATES_DIR): string[] {
  const errors: string[] = [];
  try {
    readDecisions(dir);
  } catch (error) {
    errors.push(`candidates/decisions.json: ${(error as Error).message}`);
  }

  const fileErrors = candidateFiles(dir).flatMap(({ file, source, id }) => {
    const label = `candidates/${source}/${id}.json`;
    try {
      const result = candidateSchema.safeParse(
        JSON.parse(readFileSync(file, "utf8")),
      );
      if (!result.success) {
        return result.error.issues.map(
          (issue) => `${label}: ${issue.path.join(".")}: ${issue.message}`,
        );
      }
      return result.data.id === id && result.data.source === source
        ? []
        : [`${label}: id and source must match the file's name and folder`];
    } catch (error) {
      return [`${label}: ${(error as Error).message}`];
    }
  });
  return [...errors, ...fileErrors];
}

function candidateFiles(dir: string) {
  return CANDIDATE_SOURCES.flatMap((source) => {
    const folder = path.join(dir, source);
    if (!existsSync(folder)) return [];
    return readdirSync(folder)
      .filter((name) => name.endsWith(".json"))
      .sort()
      .map((name) => ({
        file: path.join(folder, name),
        source,
        id: name.slice(0, -".json".length),
      }));
  });
}

/**
 * Replaces one source's candidates with a fresh set. Unchanged ones keep their
 * old date, so a run that finds nothing new changes no files.
 */
export function writeCandidates(
  source: CandidateSource,
  candidates: Candidate[],
  dir = CANDIDATES_DIR,
) {
  const next = new Map(
    candidates.map((candidate) => [candidate.id, candidateSchema.parse(candidate)]),
  );
  if (next.size !== candidates.length) throw new Error("Two candidates share an ID");

  const old = new Map(
    readCandidates(dir)
      .filter((candidate) => candidate.source === source)
      .map((candidate) => [candidate.id, candidate]),
  );
  // A sudden drop is more likely a broken download than real closures.
  if (next.size < old.size / 2) {
    throw new Error(
      `Found only ${next.size} candidates, down from ${old.size}. Nothing was saved. Check the source, and delete data/candidates/${source} first if this is right.`,
    );
  }

  const folder = path.join(dir, source);
  mkdirSync(folder, { recursive: true });
  const counts = { added: 0, changed: 0, removed: 0, unchanged: 0 };

  for (const [id, candidate] of next) {
    const before = old.get(id);
    if (before && sameExceptDate(before, candidate)) {
      counts.unchanged++;
      continue;
    }
    counts[before ? "changed" : "added"]++;
    writeFileSync(
      path.join(folder, `${id}.json`),
      `${JSON.stringify(candidate, null, 2)}\n`,
    );
  }
  for (const id of old.keys()) {
    if (next.has(id)) continue;
    counts.removed++;
    rmSync(path.join(folder, `${id}.json`));
  }
  return counts;
}

function sameExceptDate(a: Candidate, b: Candidate) {
  const strip = ({ record, ...rest }: Candidate) =>
    JSON.stringify({ ...rest, record: { ...record, retrievedAt: "" } });
  return strip(a) === strip(b);
}
