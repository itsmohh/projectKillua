import { existsSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline";
import { Readable } from "node:stream";
import type { ReadableStream } from "node:stream/web";
import { todayInNewJersey } from "../../lib/data/dates";
import {
  REFERENCE_DIR,
  readOccupations,
  readTrades,
  socTitles,
} from "../../lib/data/reference";
import { BLS_FILE, parseFile } from "../../lib/ingest/bls-oews";
import { run, USER_AGENT } from "../../lib/ingest/run";

const file = path.join(REFERENCE_DIR, "occupations.json");

run("BLS ingest", async () => {
  const titles = socTitles(readTrades());
  const response = await fetch(BLS_FILE, {
    headers: { "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(300_000),
  });
  if (!response.ok || !response.body) {
    throw new Error(`BLS answered HTTP ${response.status}`);
  }

  // The file is over 300 MB, so read it line by line as it arrives.
  const input = Readable.fromWeb(response.body as ReadableStream);
  const lines = Readable.from(createInterface({ input, crlfDelay: Infinity }));
  const next = await parseFile(lines, titles, todayInNewJersey());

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
