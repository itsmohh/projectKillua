import path from "node:path";
import { readCandidates, readDecisions } from "../lib/data/candidates";
import { readDataFiles } from "../lib/data/files";
import { readTrades } from "../lib/data/reference";
import { programSchema, providerSchema } from "../lib/data/schema";
import { todayInNewJersey } from "../lib/data/dates";
import { newListingsPerDay } from "../lib/data/limits";
import { applyDecisions, findLeads } from "../lib/ingest/leads";
import { readWatchLeads } from "../lib/watch";

// Drafts and archived programs count as already handled, so this reads the
// files directly. repository.ts returns only what the public can see.
const dataDir = path.join(process.cwd(), "data");
const providers = readDataFiles(dataDir, "providers").map((file) =>
  providerSchema.parse(JSON.parse(file.text)),
);
const programs = readDataFiles(dataDir, "programs").map((file) =>
  programSchema.parse(JSON.parse(file.text)),
);

const trades = readTrades();
const found = findLeads(readCandidates(), providers, programs);

// npm run leads -- --counts: how many leads each field has, on hold or not.
if (process.argv.includes("--counts")) {
  const { kept } = applyDecisions(found, readDecisions());
  console.log("Field | Leads | In both sources | Only TrainingProviderResults.gov | Only College Scorecard | Already listed");
  for (const [key, { name, onHold }] of Object.entries(trades)) {
    const leads = kept.filter((lead) => lead.trade === key);
    const from = (...sources: string[]) =>
      leads.filter((lead) => {
        const has = new Set<string>(lead.candidates.map((c) => c.source));
        return has.size === sources.length && sources.every((source) => has.has(source));
      }).length;
    console.log(
      [
        `${name}${onHold ? " (on hold)" : ""}`,
        leads.length,
        from("training-provider-results", "scorecard"),
        from("training-provider-results"),
        from("scorecard"),
        leads.filter((lead) => lead.programSlugs.length > 0).length,
      ].join(" | "),
    );
  }
  process.exit();
}

console.log(`Add up to ${newListingsPerDay(todayInNewJersey())} new listings today.\n`);
const fromWatchlist = readWatchLeads().filter(({ program, skipped }) => !program && !skipped);
if (fromWatchlist.length > 0) {
  console.log(`${fromWatchlist.length} leads from the watchlist. Take these first:`);
  for (const { title, institution, url, foundOn } of fromWatchlist) {
    console.log(`  ${title} | ${institution} | ${url} | found ${foundOn}`);
  }
  console.log();
}

const all = found.filter((lead) => !trades[lead.trade]?.onHold);
if (all.length < found.length) {
  console.log(`${found.length - all.length} leads are in fields on hold. Don't list them yet.`);
}
const waiting = all.filter((lead) => lead.programSlugs.length === 0);
const { kept, excluded, toCheck } = applyDecisions(waiting, readDecisions());

console.log(
  `${kept.length} leads to check, ${all.length - waiting.length} already listed, ${excluded} excluded.\n`,
);

const noSchoolId = new Set(toCheck.map((lead) => `${lead.provider}, ${lead.city}`));
if (noSchoolId.size > 0) {
  console.log("No federal school ID found, so check these for duplicates by hand:");
  for (const name of noSchoolId) console.log(`  ${name}`);
  console.log();
}

for (const lead of kept) {
  const byJob = lead.candidates.some((c) => c.trades[lead.trade].includes("soc"));
  const sources = [...new Set(lead.candidates.map((c) => c.source))].join(" + ");
  console.log(
    [
      lead.trade,
      lead.provider,
      lead.city,
      lead.website ?? "no website yet",
      sources,
      byJob ? "job code (SOC)" : "program code only (CIP)",
    ].join(" | "),
  );
}
