import path from "node:path";
import { todayInNewJersey } from "../lib/data/dates";
import { checkCandidates } from "../lib/data/candidates";
import { readDataFiles } from "../lib/data/files";
import { checkUniverse, readUniverse } from "../lib/data/universe";
import { validateData } from "../lib/data/validate";
import { readReviews } from "../lib/publish/review";
import { checkWatchlist, readWatchLeads, readWatchState, readWatchlist } from "../lib/watch";

// The examples are frozen, so check them against the day they were written.
// Otherwise they would start failing as "not verified recently".
const EXAMPLES_WRITTEN = "2026-12-26";

const dataDir = path.join(process.cwd(), "data");

const runs = [
  { label: "data", result: validateData(dataDir, todayInNewJersey()) },
  {
    label: "data/_examples",
    result: validateData(path.join(dataDir, "_examples"), EXAMPLES_WRITTEN),
  },
];

for (const { label, result } of runs) {
  // Going out of date never fails this check. `npm run health` does that.
  const warnings = [...result.warnings, ...result.overdue];
  console.log(
    `${label}: ${result.programs} programs, ${result.providers} providers, ` +
      `${result.errors.length} errors, ${warnings.length} warnings`,
  );
  for (const warning of warnings) console.warn(`  warning  ${warning}`);
  for (const error of result.errors) console.error(`  error    ${error}`);
}

const candidateErrors = checkCandidates();
console.log(`data/candidates: ${candidateErrors.length} errors`);
for (const error of candidateErrors) console.error(`  error    ${error}`);
if (candidateErrors.length > 0) process.exitCode = 1;

// A listing is named after its file, which validateData checks.
const slugs = (folder: "programs" | "providers") =>
  readDataFiles(dataDir, folder).map((file) => ({ slug: path.basename(file.path, ".json") }));
const universe = readUniverse();
readWatchState();
readReviews(dataDir);
const universeErrors = [
  ...checkUniverse(universe, slugs("providers"), slugs("programs")),
  ...checkWatchlist(universe, readWatchlist(), readWatchLeads()),
];
console.log(`data/universe: ${universeErrors.length} errors`);
for (const error of universeErrors) console.error(`  error    ${error}`);
if (universeErrors.length > 0) process.exitCode = 1;

if (runs.some(({ result }) => result.errors.length > 0)) process.exitCode = 1;
