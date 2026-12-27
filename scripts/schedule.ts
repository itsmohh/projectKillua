import { writeFileSync } from "node:fs";
import path from "node:path";
import { readCandidates } from "../lib/data/candidates";
import { todayInNewJersey } from "../lib/data/dates";
import { readDataFiles } from "../lib/data/files";
import { programSchema, providerSchema } from "../lib/data/schema";
import { run } from "../lib/ingest/run";
import { MAX_DEEP_CHECKS, pageKey, runSchedule } from "../lib/schedule/run";
import { readState, writeState } from "../lib/schedule/state";
import { createCrawler } from "../lib/verify/crawler";
import { applyVerification } from "../lib/verify/verify";

// npm run schedule [-- --dry-run]
const dryRun = process.argv.includes("--dry-run");

run("Schedule", async () => {
  const dataDir = path.join(process.cwd(), "data");
  const today = todayInNewJersey();
  const state = readState(dataDir);
  const read = (kind: "programs" | "providers") =>
    readDataFiles(dataDir, kind).map((file) => ({ file, json: JSON.parse(file.text) }));
  const programs = read("programs");
  const providers = read("providers");

  const result = await runSchedule({
    programs: programs.map(({ json }) => programSchema.parse(json)),
    providers: providers.map(({ json }) => providerSchema.parse(json)),
    state,
    today,
    candidates: readCandidates(),
    getPage: createCrawler({
      known: (address) => {
        const page = state.pages[pageKey(address)];
        return page?.fingerprint ? page : undefined;
      },
    }),
  });

  console.log(
    `Checked ${result.checked} listings: ${result.verified.size} unchanged, ` +
      `${result.queue.length} to read again.`,
  );
  const now = result.queue.slice(0, MAX_DEEP_CHECKS);
  if (now.length > 0) console.log("\nRead these again now, in this order (see docs/ENRICH.md):");
  for (const { listing, reasons } of now) console.log(`  ${listing}\n    ${reasons.join("\n    ")}`);
  const later = result.queue.length - now.length;
  if (later > 0) console.log(`\n${later} more wait for the next run (the limit is ${MAX_DEEP_CHECKS}).`);
  for (const entry of result.state.forced) {
    if (!("aid" in entry)) continue;
    console.log(`\nRe-check this aid too: npm run verify -- --reference ${entry.aid} --write`);
    console.log(`    ${entry.reason}`);
  }
  if (result.unreachable.length > 0) console.log("\nCouldn't reach these, so we'll try again next time:");
  for (const { url, reason } of result.unreachable) console.log(`  ${url}: ${reason}`);

  if (dryRun) return console.log("\nDry run: nothing was saved.");
  const unchanged = { failed: [], unchecked: [], badSources: [] };
  for (const { file, json } of [...programs, ...providers]) {
    if (!result.verified.has(file.slug)) continue;
    const next = applyVerification(json, unchanged, today);
    const freshness = result.freshness.get(file.slug);
    if (freshness) next.freshness = freshness;
    writeFileSync(path.join(dataDir, file.path), `${JSON.stringify(next, null, 2)}\n`);
  }
  writeState(dataDir, result.state);
});
