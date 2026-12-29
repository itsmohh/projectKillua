import path from "node:path";
import { coverageReport, findCoverage, STATUSES } from "../lib/coverage";
import { readDataFiles } from "../lib/data/files";
import { programSchema, providerSchema } from "../lib/data/schema";
import { CATEGORIES, CATEGORY_KEYS, readUniverse } from "../lib/data/universe";

// npm run coverage: the coverage tables, then every place with its status.
// Sponsors nobody has checked are only counted. Add -- --all to print them too.
const dataDir = path.join(process.cwd(), "data");
const universe = readUniverse();
const providers = readDataFiles(dataDir, "providers").map((f) => providerSchema.parse(JSON.parse(f.text)));
const programs = readDataFiles(dataDir, "programs").map((f) => programSchema.parse(JSON.parse(f.text)));

console.log(coverageReport(universe, providers, programs).join("\n"));
const rows = findCoverage(universe, providers, programs);
for (const key of CATEGORY_KEYS) {
  console.log(`\n### ${CATEGORIES[key].name}\n`);
  let hidden = 0;
  for (const row of rows.filter(({ category }) => category === key)) {
    if (key === "apprenticeship-sponsors" && !row.kind && row.status === "not_checked" && !process.argv.includes("--all")) {
      hidden++;
      continue;
    }
    const programsListed = row.status === "listed" ? ` (${row.listed.length})` : "";
    const where = row.counties.join(", ") || "county not given";
    console.log(`- ${row.name}, ${where}: ${STATUSES[row.status]}${programsListed}${row.note ? `. ${row.note}` : ""}`);
  }
  if (hidden > 0) console.log(`- ${hidden} more, not checked yet. Add \`-- --all\` to see them.`);
}
