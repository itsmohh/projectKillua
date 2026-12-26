import path from "node:path";
import { validateData } from "../lib/data/validate";

// The examples are frozen, so check them against the day they were written.
// Otherwise they would start failing as "not verified recently".
const EXAMPLES_WRITTEN = "2026-12-26";

const dataDir = path.join(process.cwd(), "data");
const today = new Date().toISOString().slice(0, 10);

const runs = [
  { label: "data", result: validateData(dataDir, today) },
  {
    label: "data/_examples",
    result: validateData(path.join(dataDir, "_examples"), EXAMPLES_WRITTEN),
  },
];

for (const { label, result } of runs) {
  console.log(
    `${label}: ${result.programs} programs, ${result.providers} providers, ` +
      `${result.errors.length} errors, ${result.warnings.length} warnings`,
  );
  for (const warning of result.warnings) console.warn(`  warning  ${warning}`);
  for (const error of result.errors) console.error(`  error    ${error}`);
}

if (runs.some(({ result }) => result.errors.length > 0)) process.exitCode = 1;
