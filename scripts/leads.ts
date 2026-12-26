import path from "node:path";
import { readCandidates } from "../lib/data/candidates";
import { readDataFiles } from "../lib/data/files";
import { programSchema, providerSchema } from "../lib/data/schema";
import { findLeads } from "../lib/ingest/leads";

// Drafts and archived programs count as already handled, so this reads the
// files directly. repository.ts returns only what the public can see.
const dataDir = path.join(process.cwd(), "data");
const providers = readDataFiles(dataDir, "providers").map((file) =>
  providerSchema.parse(JSON.parse(file.text)),
);
const programs = readDataFiles(dataDir, "programs").map((file) =>
  programSchema.parse(JSON.parse(file.text)),
);

const leads = findLeads(readCandidates(), providers, programs);
const waiting = leads.filter((lead) => lead.programSlugs.length === 0);

console.log(
  `${waiting.length} leads to check, ${leads.length - waiting.length} already listed.\n`,
);

const noSchoolId = new Set(
  waiting
    .filter((lead) => lead.candidates.every((c) => !c.provider.ipedsUnitId))
    .map((lead) => `${lead.provider}, ${lead.city}`),
);
if (noSchoolId.size > 0) {
  console.log("No federal school ID found, so check these for duplicates by hand:");
  for (const name of noSchoolId) console.log(`  ${name}`);
  console.log();
}

for (const lead of waiting) {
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
