import path from "node:path";
import { readCandidates, readDecisions } from "../lib/data/candidates";
import { readDataFiles } from "../lib/data/files";
import { programSchema, providerSchema } from "../lib/data/schema";
import { applyDecisions, findLeads } from "../lib/ingest/leads";

// Drafts and archived programs count as already handled, so this reads the
// files directly. repository.ts returns only what the public can see.
const dataDir = path.join(process.cwd(), "data");
const providers = readDataFiles(dataDir, "providers").map((file) =>
  providerSchema.parse(JSON.parse(file.text)),
);
const programs = readDataFiles(dataDir, "programs").map((file) =>
  programSchema.parse(JSON.parse(file.text)),
);

const all = findLeads(readCandidates(), providers, programs);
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
