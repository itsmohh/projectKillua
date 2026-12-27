import { unzipSync } from "fflate";
import { parseCsv } from "./csv";
import { providerKey, simplify } from "./names";

/**
 * The federal school directory (IPEDS), with each school's ID, other names and
 * address. College Scorecard uses the same IDs. A new file comes out each year.
 */
export const DIRECTORY_URL =
  "https://nces.ed.gov/ipeds/datacenter/data/HD2024.zip";

/**
 * What each school awarded in 2023-24, by exact program code. College Scorecard
 * has only the first four digits, which can mix very different programs.
 */
export const AWARDS_URL =
  "https://nces.ed.gov/ipeds/datacenter/data/C2024_A.zip";

export type School = {
  unitId: string;
  /** The official name, then any others the school goes by. */
  names: string[];
  address: string;
  city: string;
  zip: string;
};

/** New Jersey schools in the directory. */
export function readSchools(file: Uint8Array): School[] {
  const [csv] = Object.values(
    unzipSync(file, { filter: ({ name }) => /^hd\d{4}\.csv$/i.test(name) }),
  );
  if (!csv) throw new Error("The school directory has no HD file");

  const schools = parseCsv(new TextDecoder().decode(csv))
    .filter((row) => row.STABBR === "NJ")
    .map((row) => ({
      unitId: row.UNITID,
      names: [row.INSTNM, ...row.IALIAS.split(/[|;]|\s{2,}/)]
        .map((name) => name.trim())
        .filter(Boolean),
      address: row.ADDR,
      city: row.CITY,
      zip: row.ZIP.slice(0, 5),
    }));
  if (schools.length === 0) {
    throw new Error("The school directory has no New Jersey schools");
  }
  return schools;
}

/**
 * The school a provider is, or null if that isn't clear. It has to have the
 * same name in the same city, or the same street address and a name that starts
 * with the same word ("Middlesex County College" is now "Middlesex College").
 * An address alone isn't enough, because schools share buildings.
 */
export function findSchool(
  provider: { name: string; address: string; city: string; zip: string | null },
  schools: School[],
): School | null {
  const key = providerKey(provider.name, provider.city);
  const sameName = schools.filter((school) =>
    school.names.some((name) => providerKey(name, school.city) === key),
  );
  if (sameName.length > 0) return sameName.length === 1 ? sameName[0] : null;

  const street = streetKey(provider.address);
  if (!street) return null;
  const sameAddress = schools.filter(
    (school) =>
      streetKey(school.address) === street &&
      (school.zip === provider.zip ||
        simplify(school.city) === simplify(provider.city)) &&
      school.names.some((name) => firstWord(name) === firstWord(provider.name)),
  );
  return sameAddress.length === 1 ? sameAddress[0] : null;
}

/** "2600 Woodbridge Avenue, Suite 3" becomes "2600 woodbridge". */
function streetKey(address: string) {
  return simplify(address).match(/^\d+ \w+/)?.[0] ?? null;
}

function firstWord(name: string) {
  return simplify(name).split(" ")[0];
}

/** IPEDS award levels, as College Scorecard's credential levels. */
const CREDENTIALS: Record<string, number> = {
  // Certificates and diplomas below an associate degree.
  "2": 1,
  "4": 1,
  "20": 1,
  "21": 1,
  // Associate degree.
  "3": 2,
};

/** The exact program codes a school reports for each credential level. */
export type Awards = Map<string, string[]>;

export function awardsKey(unitId: string, credential: number) {
  return `${unitId}-${credential}`;
}

export function readAwards(file: Uint8Array, unitIds: Set<string>): Awards {
  const files = unzipSync(file, {
    filter: ({ name }) => /^c\d{4}_a(_rv)?\.csv$/i.test(name),
  });
  // A revised file ("_rv") replaces the first one.
  const name = Object.keys(files).sort((a, b) => b.length - a.length)[0];
  if (!name) throw new Error("The school awards file has no data");

  // The file covers the whole country, so keep only our schools before parsing.
  const [header, ...lines] = new TextDecoder().decode(files[name]).split(/\r?\n/);
  const ours = lines.filter((line) => unitIds.has(line.slice(0, line.indexOf(","))));
  const awards: Awards = new Map();
  for (const row of parseCsv([header, ...ours].join("\n"))) {
    const credential = CREDENTIALS[row.AWLEVEL];
    if (!credential) continue;
    const key = awardsKey(row.UNITID, credential);
    const codes = awards.get(key) ?? [];
    if (!codes.includes(row.CIPCODE)) awards.set(key, [...codes, row.CIPCODE]);
  }
  if (awards.size === 0) throw new Error("The awards file has none of our schools");
  return awards;
}
