import path from "node:path";
import { readCandidates, readDecisions } from "../lib/data/candidates";
import { todayInNewJersey } from "../lib/data/dates";
import { readDataFiles } from "../lib/data/files";
import { readAid, readGuides, readLicenses, staleReference } from "../lib/data/reference";
import { programSchema, providerSchema } from "../lib/data/schema";
import { readUniverse } from "../lib/data/universe";
import { validateData } from "../lib/data/validate";
import { healthReport, recheckedListings } from "../lib/health";
import { readState } from "../lib/schedule/state";

// For updater runs. Listings that have gone out of date are errors here, while
// validate:data only warns about them.
const dataDir = path.join(process.cwd(), "data");
const today = todayInNewJersey();

const basics = validateData(dataDir, today);
if (basics.errors.length > 0) {
  // Files that don't match their schema can't be counted.
  console.error(["Fix these first:", ...basics.errors].join("\n  "));
  process.exitCode = 1;
} else {
  const programs = readDataFiles(dataDir, "programs").map((file) =>
    programSchema.parse(JSON.parse(file.text)),
  );
  const providers = readDataFiles(dataDir, "providers").map((file) =>
    providerSchema.parse(JSON.parse(file.text)),
  );
  const state = readState(dataDir);
  const listings = new Map([...programs, ...providers].map((record) => [record.slug, record]));
  const validation = validateData(
    dataDir,
    today,
    undefined,
    recheckedListings(state, listings),
  );
  validation.warnings.push(...staleReference({ licenses: readLicenses(), aid: readAid(), guides: readGuides() }, today));
  const { text, failed } = healthReport({
    programs,
    providers,
    state,
    validation,
    candidates: readCandidates(),
    decisions: readDecisions(),
    universe: readUniverse(),
    today,
  });
  console.log(text);
  if (failed) process.exitCode = 1;
}
