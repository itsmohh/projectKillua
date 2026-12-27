import type { Candidate } from "../data/candidates";
import type { Trades } from "../data/reference";
import { findSchool, type School } from "./ipeds";
import { slugify } from "./names";

/**
 * The "full file" linked from https://www.trainingproviderresults.gov/#!/about.
 *
 * For discovery only. DOL names New Jersey among the states with data quality
 * concerns, and it shows: many rows carry another provider's website, and some
 * costs aren't believable. So we don't keep links or costs at all.
 */
export const DOWNLOAD_URL =
  "https://www.trainingproviderresults.gov/data/DownloadPrograms.xlsx";

const COLUMNS = {
  provider: "d101_eligible_training_provider",
  title: "d105_program_name",
  cip: "d110_cip_code",
  soc1: "d117_program_soc_occupation_1",
  soc2: "d118_program_soc_occupation_2",
  soc3: "d119_program_soc_occupation_3",
  address: "address",
  city: "city",
  state: "state",
  zip: "zip",
} as const;

/**
 * New Jersey programs with one of our trades' job codes or program codes. More
 * than half of the state's rows have no job code, so we need both.
 */
export function findTradePrograms(
  rows: Iterable<Record<string, string>>,
  trades: Trades,
  schools: School[],
  retrievedAt: string,
): Candidate[] {
  const candidates = new Map<string, Candidate>();
  let checkedColumns = false;

  for (const row of rows) {
    if (!checkedColumns) {
      const missing = Object.values(COLUMNS).filter((name) => !(name in row));
      if (missing.length > 0) {
        throw new Error(`The file's columns changed. Missing: ${missing.join(", ")}`);
      }
      checkedColumns = true;
    }
    if (row[COLUMNS.state] !== "NJ") continue;

    const soc = [row[COLUMNS.soc1], row[COLUMNS.soc2], row[COLUMNS.soc3]]
      .map(parseSoc)
      .filter((code) => code !== null);
    const cip = parseCip(row[COLUMNS.cip]);
    const matching: Candidate["trades"] = {};
    for (const [key, trade] of Object.entries(trades)) {
      const by: Candidate["trades"][string] = [];
      if (soc.some((code) => code in trade.soc)) by.push("soc");
      if (cip && cip in trade.cip) by.push("cip");
      if (by.length > 0) matching[key] = by;
    }
    if (Object.keys(matching).length === 0) continue;

    const provider = clean(row[COLUMNS.provider]);
    const title = clean(row[COLUMNS.title]);
    const city = clean(row[COLUMNS.city]);
    const zip = parseZip(row[COLUMNS.zip]);
    const address = clean(row[COLUMNS.address]);
    // The file has no ID for each program, so build one from what identifies it.
    const id = slugify(`${provider} ${title}`);

    // Some programs are in the file twice, with different codes.
    const twin = candidates.get(id);
    if (twin) {
      for (const [key, by] of Object.entries(matching)) {
        twin.trades[key] = [...new Set([...(twin.trades[key] ?? []), ...by])];
      }
      twin.codes.cip = [...new Set([...twin.codes.cip, ...(cip ? [cip] : [])])];
      twin.codes.soc = [...new Set([...twin.codes.soc, ...soc])];
      continue;
    }

    candidates.set(id, {
      id,
      source: "training-provider-results",
      discoveryOnly: true,
      title,
      trades: matching,
      codes: { cip: cip ? [cip] : [], cipFamily: [], soc: [...new Set(soc)] },
      credential: null,
      recentAwards: null,
      provider: {
        name: provider,
        city: city || null,
        state: "NJ",
        zip,
        website: null,
        ipedsUnitId:
          findSchool({ name: provider, address, city, zip }, schools)?.unitId ?? null,
      },
      record: {
        url: DOWNLOAD_URL,
        sourceType: "dataset",
        recordId: `${provider} | ${title}`,
        retrievedAt,
      },
    });
  }

  if (!checkedColumns) throw new Error("The file has no rows");
  return [...candidates.values()];
}

/** "49-902100" and "49-9021" both become "49-9021". */
function parseSoc(value: string) {
  return value.trim().match(/^\d{2}-\d{4}/)?.[0] ?? null;
}

/** Excel stores codes as numbers, so 46.0302 arrives as "46.030200000000001". */
function parseCip(value: string) {
  const number = Number(value);
  return value.trim() !== "" && number >= 1 && number < 100
    ? number.toFixed(4).padStart(7, "0")
    : null;
}

/** Excel drops the leading zero that every New Jersey ZIP code has. */
function parseZip(value: string) {
  return value.trim().match(/^\d{4,5}/)?.[0].padStart(5, "0") ?? null;
}

function clean(value: string) {
  return value.replace(/\s+/g, " ").trim();
}
