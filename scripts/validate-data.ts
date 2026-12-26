import path from "node:path";
import { todayInNewJersey } from "../lib/data/dates";
import { checkCandidates } from "../lib/data/candidates";
import { validateData } from "../lib/data/validate";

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

if (runs.some(({ result }) => result.errors.length > 0)) process.exitCode = 1;
