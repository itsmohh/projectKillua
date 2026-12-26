import { unzipSync } from "fflate";
import { parseCsv } from "./csv";
import { providerKey, simplify } from "./names";

/**
 * The federal school directory (IPEDS), with each school's ID, other names and
 * address. College Scorecard uses the same IDs. A new file comes out each year.
 */
export const DIRECTORY_URL =
  "https://nces.ed.gov/ipeds/datacenter/data/HD2024.zip";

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
