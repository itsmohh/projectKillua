import { setTimeout as sleep } from "node:timers/promises";
import { writeCandidates } from "../../lib/data/candidates";
import { todayInNewJersey } from "../../lib/data/dates";
import { readTrades } from "../../lib/data/reference";
import { AWARDS_URL, readAwards } from "../../lib/ingest/ipeds";
import { run, USER_AGENT } from "../../lib/ingest/run";
import {
  fetchSchools,
  findTradePrograms,
  schoolsUrl,
} from "../../lib/ingest/scorecard";

run("College Scorecard ingest", async () => {
  const key = process.env.DATA_GOV_API_KEY;
  if (!key) throw new Error("DATA_GOV_API_KEY isn't set. See README.md.");

  const schools = await fetchSchools(async (page) => {
    if (page > 0) await sleep(1000);
    const response = await fetch(schoolsUrl(page), {
      // Sent as a header, so the key never appears in an address or error.
      headers: { "User-Agent": USER_AGENT, "X-Api-Key": key },
      signal: AbortSignal.timeout(60_000),
    });
    if (!response.ok) throw new Error(`The API answered HTTP ${response.status}`);
    return response.json();
  });

  const response = await fetch(AWARDS_URL, {
    headers: { "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(300_000),
  });
  if (!response.ok) throw new Error(`${AWARDS_URL} answered HTTP ${response.status}`);
  const awards = readAwards(
    new Uint8Array(await response.arrayBuffer()),
    new Set(schools.map(({ id }) => String(id))),
  );

  const found = findTradePrograms(schools, readTrades(), awards, todayInNewJersey());
  console.log(`Found ${found.length} programs in ${schools.length} schools.`);
  console.log(writeCandidates("scorecard", found));
});
