import { writeCandidates } from "../../lib/data/candidates";
import { todayInNewJersey } from "../../lib/data/dates";
import { readTrades } from "../../lib/data/reference";
import { DIRECTORY_URL, readSchools } from "../../lib/ingest/ipeds";
import { run, USER_AGENT } from "../../lib/ingest/run";
import {
  DOWNLOAD_URL,
  findTradePrograms,
} from "../../lib/ingest/training-provider-results";
import { readRows } from "../../lib/ingest/xlsx";

run("TrainingProviderResults.gov ingest", async () => {
  const [schoolsFile, programsFile] = await Promise.all([
    download(DIRECTORY_URL),
    download(DOWNLOAD_URL),
  ]);
  const found = findTradePrograms(
    readRows(programsFile),
    readTrades(),
    readSchools(schoolsFile),
    todayInNewJersey(),
  );
  console.log(`Found ${found.length} programs.`);
  console.log(writeCandidates("training-provider-results", found));
});

async function download(url: string) {
  const response = await fetch(url, {
    headers: { "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(300_000),
  });
  if (!response.ok) throw new Error(`${url} answered HTTP ${response.status}`);
  return new Uint8Array(await response.arrayBuffer());
}
