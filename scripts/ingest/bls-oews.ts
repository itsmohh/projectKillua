import { existsSync, writeFileSync } from "node:fs";
import path from "node:path";
import { todayInNewJersey } from "../../lib/data/dates";
import {
  REFERENCE_DIR,
  readOccupations,
  readTrades,
  socTitles,
} from "../../lib/data/reference";
import { BLS_API, parseResponse, seriesFor } from "../../lib/ingest/bls-oews";
import { run, USER_AGENT } from "../../lib/ingest/run";

const file = path.join(REFERENCE_DIR, "occupations.json");

run("BLS ingest", async () => {
  const titles = socTitles(readTrades());
  const response = await fetch(BLS_API, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "User-Agent": USER_AGENT,
    },
    body: JSON.stringify({ seriesid: seriesFor([...titles.keys()]) }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`BLS answered HTTP ${response.status}`);

  const next = parseResponse(await response.json(), titles, todayInNewJersey());

  // BLS updates once a year. Leave the file alone if only the date would change.
  if (existsSync(file)) {
    const current = readOccupations();
    const same = { ...next, retrievedAt: current.retrievedAt };
    if (JSON.stringify(same) === JSON.stringify(current)) {
      console.log(`No change. Still May ${current.year} data.`);
      return;
    }
  }
  writeFileSync(file, `${JSON.stringify(next, null, 2)}\n`);
  console.log(`Saved May ${next.year} wages for ${next.occupations.length} jobs.`);
});
