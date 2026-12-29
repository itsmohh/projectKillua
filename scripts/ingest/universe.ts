import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { todayInNewJersey } from "../../lib/data/dates";
import {
  formatList,
  readList,
  UNIVERSE_DIR,
  type CategoryKey,
  type Institution,
  type UniverseList,
} from "../../lib/data/universe";
import { DIRECTORY_URL } from "../../lib/ingest/ipeds";
import { run, USER_AGENT } from "../../lib/ingest/run";
import { SCORECARD_API } from "../../lib/ingest/scorecard";
import {
  collegesUrl,
  DISTRICTS_URL,
  fetchColleges,
  findColleges,
  readSchoolCounties,
  readSponsors,
  readVocationalDistricts,
  readZipCounties,
  SCHOOL_PLACES_URL,
  SPONSORS_URL,
} from "../../lib/ingest/universe";

// Refreshes the three coverage lists that come as downloads. The other three are
// short web pages, kept by hand. What we've checked is in checks.json, which
// this never changes.
run("Coverage lists", async () => {
  const key = process.env.DATA_GOV_API_KEY;
  if (!key) throw new Error("DATA_GOV_API_KEY isn't set. See README.md.");

  const get = async (url: string, headers: Record<string, string> = {}) => {
    const response = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, ...headers },
      signal: AbortSignal.timeout(120_000),
    });
    if (!response.ok) throw new Error(`${new URL(url).host} answered HTTP ${response.status}`);
    return response;
  };
  const bytes = async (url: string) => new Uint8Array(await (await get(url)).arrayBuffer());

  const [districts, directory, places, sponsors, colleges] = await Promise.all([
    bytes(DISTRICTS_URL),
    bytes(DIRECTORY_URL),
    bytes(SCHOOL_PLACES_URL),
    get(SPONSORS_URL).then((response) => response.text()),
    fetchColleges(async (page) => {
      if (page > 0) await sleep(1000);
      // Sent as a header, so the key never appears in an address or error.
      return (await get(collegesUrl(page), { "X-Api-Key": key })).json();
    }),
  ]);

  save("county-vocational", readVocationalDistricts(districts), {
    sources: [["Common Core of Data, 2024-25 district directory, US Department of Education", DISTRICTS_URL]],
    notes: [],
  });
  save("colleges", findColleges(colleges, readSchoolCounties(directory)), {
    sources: [
      ["College Scorecard, US Department of Education", SCORECARD_API],
      ["IPEDS 2024 school directory, US Department of Education (counties)", DIRECTORY_URL],
    ],
    notes: [
      "Schools that give degrees. County colleges have their own list. Trade schools that give only certificates aren't on any list here.",
      "Seminaries and rabbinical colleges are marked, so the report can count them apart.",
    ],
  });
  save("apprenticeship-sponsors", readSponsors(sponsors, readZipCounties(places)), {
    sources: [
      ["Apprenticeship sponsors, Office of Apprenticeship, US Department of Labor", SPONSORS_URL],
      ["Public school locations, 2024-25, US Department of Education (counties by ZIP code)", SCHOOL_PLACES_URL],
    ],
    notes: [
      "Only organizations the file calls sponsors, with an address in New Jersey. Unions based in Pennsylvania or New York that also train people here aren't on it.",
      "The file doesn't say which sponsors are taking apprentices now. Some registered decades ago.",
      "Some counties in the file are wrong. We use the county of the ZIP code when it's in only one, and the file's county otherwise.",
      "Contact names, emails, phone numbers and street addresses are left out on purpose.",
    ],
  });
});

function save(
  category: CategoryKey,
  institutions: Institution[],
  { sources, notes }: { sources: [name: string, url: string][]; notes: string[] },
) {
  const old = readList(category);
  const sorted = institutions.toSorted((a, b) => (a.id < b.id ? -1 : 1));
  // A sudden drop is more likely a broken download than real closures.
  if (sorted.length === 0 || (old && sorted.length < old.institutions.length / 2)) {
    throw new Error(`${category}: found only ${sorted.length}. Nothing was saved for it.`);
  }
  if (old && JSON.stringify(old.institutions) === JSON.stringify(sorted)) {
    console.log(`${category}: ${sorted.length}, no change`);
    return;
  }
  const list: UniverseList = {
    sources: sources.map(([name, url]) => ({ name, url, retrievedAt: todayInNewJersey() })),
    notes,
    institutions: sorted,
  };
  mkdirSync(UNIVERSE_DIR, { recursive: true });
  writeFileSync(path.join(UNIVERSE_DIR, `${category}.json`), formatList(list));
  console.log(`${category}: ${sorted.length}, was ${old?.institutions.length ?? 0}`);
}
