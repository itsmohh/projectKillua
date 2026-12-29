import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { readCandidates } from "../lib/data/candidates";
import { todayInNewJersey } from "../lib/data/dates";
import { readDataFiles } from "../lib/data/files";
import { programSchema, providerSchema } from "../lib/data/schema";
import { run } from "../lib/ingest/run";
import { REFERENCE_DIR, aidFacts, licenseFacts, readAid, readGuides, readLicenses } from "../lib/data/reference";
import { createCrawler } from "../lib/verify/crawler";
import { verifyReference } from "../lib/verify/reference";
import { applyVerification, verifyRecord } from "../lib/verify/verify";

// npm run verify -- [slug ...] [--write]
// npm run verify -- --reference [aid-id ...] [--write]   license rules, ways to pay and the guide pages
const args = process.argv.slice(2);
const write = args.includes("--write");
const slugs = args.filter((arg) => !arg.startsWith("--"));

run("Verification", async () => {
  const today = todayInNewJersey();
  if (args.includes("--reference")) return verifyReferenceData(today);

  const dataDir = path.join(process.cwd(), "data");
  const files = [
    ...readDataFiles(dataDir, "providers").map((file) => ({ file, schema: providerSchema })),
    ...readDataFiles(dataDir, "programs").map((file) => ({ file, schema: programSchema })),
  ].filter(({ file }) => slugs.length === 0 || slugs.includes(file.slug));

  const missing = slugs.filter((slug) => !files.some(({ file }) => file.slug === slug));
  if (missing.length > 0) throw new Error(`No listing called ${missing.join(", ")}`);

  const getPage = createCrawler();
  const candidates = readCandidates();
  let passed = 0;

  for (const { file, schema } of files) {
    const json = JSON.parse(file.text);
    const record = schema.parse(json);
    // Archived programs aren't on the site, and their pages are often gone.
    if ("status" in record && record.status === "archived") continue;

    const result = await verifyRecord(record, getPage, candidates, today);
    if (result.failed.length + result.unchecked.length === 0) passed++;
    else process.exitCode = 1;

    console.log(file.path);
    for (const { fact, reason } of result.failed) console.log(`  FAILED     ${fact}: ${reason}`);
    for (const { fact, reason } of result.unchecked) console.log(`  unchecked  ${fact}: ${reason}`);

    for (const source of record.sources) {
      if (source.sourceType !== "provider_confirmation") continue;
      console.log(`  by email   ${source.supports.join(", ")}: compare with the reply yourself`);
    }

    if (write) {
      const target = path.join(dataDir, file.path);
      const next = `${JSON.stringify(applyVerification(json, result, today), null, 2)}\n`;
      if (next !== readFileSync(target, "utf8")) writeFileSync(target, next);
    }
  }
  console.log(`\n${passed} of ${files.length} records passed.`);
});

async function verifyReferenceData(today: string) {
  const getPage = createCrawler();
  const report = (name: string, problems: { fact: string; reason: string }[]) => {
    console.log(`${name}: ${problems.length === 0 ? "passed" : ""}`);
    for (const { fact, reason } of problems) console.log(`  FAILED     ${fact}: ${reason}`);
    if (problems.length > 0) process.exitCode = 1;
  };

  const licenses = readLicenses();
  const aid = readAid();
  const guides = readGuides();
  const missing = slugs.filter((slug) => !aid.some(({ id }) => id === slug));
  if (missing.length > 0) throw new Error(`No aid called ${missing.join(", ")}`);

  for (const [trade, license] of Object.entries(licenses)) {
    if (slugs.length > 0) break;
    const { problems, record } = await verifyReference(license, licenseFacts(license), getPage, today);
    report(`license for ${trade}`, problems);
    licenses[trade] = record;
  }
  for (const [i, item] of aid.entries()) {
    if (slugs.length > 0 && !slugs.includes(item.id)) continue;
    const { problems, record } = await verifyReference(item, aidFacts(item), getPage, today);
    report(item.id, problems);
    aid[i] = record;
  }
  for (const [name, guide] of Object.entries(guides)) {
    for (const [i, item] of guide.entries()) {
      if (slugs.length > 0) break;
      const { problems, record } = await verifyReference(item, { text: item.text }, getPage, today);
      report(`${name}: ${item.id}`, problems);
      guide[i] = record;
    }
  }

  if (!write) return;
  const files = { "licenses.json": licenses, "aid.json": aid, ...Object.fromEntries(Object.entries(guides).map(([name, guide]) => [`${name}.json`, guide])) };
  for (const [name, data] of Object.entries(files)) {
    writeFileSync(path.join(REFERENCE_DIR, name), `${JSON.stringify(data, null, 2)}\n`);
  }
}
