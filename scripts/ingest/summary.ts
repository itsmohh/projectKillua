import path from "node:path";
import { readCandidates, readDecisions } from "../../lib/data/candidates";
import { readDataFiles } from "../../lib/data/files";
import { readOccupations, readTrades } from "../../lib/data/reference";
import { programSchema, providerSchema } from "../../lib/data/schema";
import { refreshSummary, type Snapshot } from "../../lib/ingest/summary";

// tsx scripts/ingest/summary.ts <copy of data/ from before> [source that failed ...]
const [oldData, ...failed] = process.argv.slice(2);
const dataDir = path.join(process.cwd(), "data");
const read = (dir: string): Snapshot => ({
  candidates: readCandidates(path.join(dir, "candidates")),
  occupations: readOccupations(path.join(dir, "reference")),
});

console.log(
  refreshSummary({
    before: read(oldData),
    after: read(dataDir),
    programs: readDataFiles(dataDir, "programs").map((f) => programSchema.parse(JSON.parse(f.text))),
    providers: readDataFiles(dataDir, "providers").map((f) => providerSchema.parse(JSON.parse(f.text))),
    decisions: readDecisions(),
    failed,
    onHold: Object.entries(readTrades()).flatMap(([key, trade]) => (trade.onHold ? [key] : [])),
  }),
);
