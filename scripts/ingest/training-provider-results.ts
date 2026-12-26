import { writeCandidates } from "../../lib/data/candidates";
import { todayInNewJersey } from "../../lib/data/dates";
import { readTrades } from "../../lib/data/reference";
import { run, USER_AGENT } from "../../lib/ingest/run";
import {
  DOWNLOAD_URL,
  findTradePrograms,
} from "../../lib/ingest/training-provider-results";
import { readRows } from "../../lib/ingest/xlsx";

run("TrainingProviderResults.gov ingest", async () => {
  const response = await fetch(DOWNLOAD_URL, {
    headers: { "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(300_000),
  });
  if (!response.ok) throw new Error(`The site answered HTTP ${response.status}`);

  const rows = readRows(new Uint8Array(await response.arrayBuffer()));
  const found = findTradePrograms(rows, readTrades(), todayInNewJersey());
  console.log(`Found ${found.length} programs.`);
  console.log(writeCandidates("training-provider-results", found));
});
