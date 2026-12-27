import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline";
import { Readable } from "node:stream";
import type { ReadableStream } from "node:stream/web";
import { todayInNewJersey } from "../../lib/data/dates";
import {
  REFERENCE_DIR,
  readTrades,
  socTitles,
} from "../../lib/data/reference";
import { BLS_EDUCATION_PAGE, parseEducation } from "../../lib/ingest/bls-education";
import { BLS_FILE, parseFile } from "../../lib/ingest/bls-oews";
import { run, USER_AGENT } from "../../lib/ingest/run";
import { createCrawler } from "../../lib/verify/crawler";

const file = path.join(REFERENCE_DIR, "occupations.json");

run("BLS ingest", async () => {
  const titles = socTitles(readTrades());
  const page = await createCrawler()(BLS_EDUCATION_PAGE);
  if (!page.ok) throw new Error(`Couldn't read the BLS education table: ${page.reason}`);
  const education = parseEducation(page.page.text, titles);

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
  const next = await parseFile(lines, titles, education, todayInNewJersey());

  // BLS updates once a year. Leave the file alone if only the date would change.
  if (existsSync(file)) {
    // Not checked against the schema, so this can also fix a file that fails it.
    const current = JSON.parse(readFileSync(file, "utf8"));
    const same = { ...next, retrievedAt: current.retrievedAt };
    if (JSON.stringify(same) === JSON.stringify(current)) {
      console.log(`No change. Still May ${current.year} data.`);
      return;
    }
  }
  writeFileSync(file, `${JSON.stringify(next, null, 2)}\n`);
  console.log(`Saved May ${next.year} wages for ${next.occupations.length} jobs.`);
});
