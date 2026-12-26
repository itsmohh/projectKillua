import path from "node:path";
import { todayInNewJersey } from "../lib/data/dates";
import { validateData } from "../lib/data/validate";

// For updater runs: listings that have gone out of date are errors here, while
// validate:data only warns about them. The rest of the report comes in step 12.
const result = validateData(
  path.join(process.cwd(), "data"),
  todayInNewJersey(),
);
const errors = [...result.errors, ...result.overdue];

console.log(
  `Data health: ${result.programs} programs, ${result.providers} providers, ` +
    `${errors.length} errors, ${result.warnings.length} warnings`,
);
for (const warning of result.warnings) console.warn(`  warning  ${warning}`);
for (const error of errors) console.error(`  error    ${error}`);

if (errors.length > 0) process.exitCode = 1;
