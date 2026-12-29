import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import type { County } from "../data/universe";
import { findColleges, readSponsors, readVocationalDistricts, type College } from "./universe";

const HEADER =
  "ORGANIZATION NAME,ORGANIZATION TYPE,ORGANIZATION URL,ADDRESS,CITY,STATE,ZIP,COUNTY,CONTACT PERSON,EMAIL,PHONE";
const sponsor = (name: string, zip: string, county: string, type = "Sponsor", state = "NJ") =>
  `"${name}",${type},,1 Secret St,NEWARK,${state},${zip},${county} County,Pat Doe,pat@example.com,555-555-0100`;

describe("readSponsors", () => {
  it("never keeps contact details", () => {
    const [row] = readSponsors([HEADER, sponsor("Acme", "7102", "Essex")].join("\n"), new Map());
    expect(row).toEqual({
      id: "sponsor-acme-07102",
      name: "Acme",
      city: "Newark",
      counties: ["Essex"],
      website: null,
    });
  });

  it("keeps New Jersey sponsors once each, and marks unions", () => {
    const csv = [
      HEADER,
      sponsor("Plumbers, Local 24 JATC", "07006", "Essex"),
      sponsor("Plumbers, Local 24 JATC", "07006", "Essex"),
      sponsor("Local Heating and Cooling", "07740", "Monmouth"),
      sponsor("A School", "07740", "Monmouth", "Educator"),
      sponsor("Elsewhere", "19103", "Philadelphia", "Sponsor", "PA"),
    ].join("\n");
    expect(readSponsors(csv, new Map()).map(({ name, kind }) => [name, kind])).toEqual([
      ["Plumbers, Local 24 JATC", "union"],
      ["Local Heating and Cooling", undefined],
    ]);
  });

  it("uses the ZIP code's county when it's in only one", () => {
    const csv = [HEADER, sponsor("One", "07306", "Passaic"), sponsor("Two", "08501", "Mercer")].join("\n");
    const zips = new Map<string, Set<County>>([
      ["07306", new Set<County>(["Hudson"])],
      ["08501", new Set<County>(["Monmouth", "Mercer"])],
    ]);
    expect(readSponsors(csv, zips).map(({ counties }) => counties)).toEqual([["Hudson"], ["Mercer"]]);
  });
});

it("keeps only New Jersey's vocational districts", () => {
  const csv = [
    "ST,LEAID,LEA_NAME,LEA_TYPE_TEXT,LCITY,WEBSITE",
    "NJ,1,Cape May County Technical High School District,Specialized public school district,Cape May,http://a.org",
    "NJ,2,Newark,Regular public school district,Newark,",
    "PA,3,Essex Vocational,Specialized public school district,Erie,",
  ].join("\n");
  const rows = readVocationalDistricts(zipSync({ "ccd_lea_029.csv": strToU8(csv) }));
  expect(rows.map(({ id, counties }) => [id, counties])).toEqual([["nces-1", ["Cape May"]]]);
});

it("leaves out county colleges and certificate schools, and marks seminaries", () => {
  const college = (id: number, name: string, ownership: number, highest: number): College => ({
    id,
    "school.name": name,
    "school.ownership": ownership,
    "school.degrees_awarded.highest": highest,
  });
  const found = findColleges(
    [
      college(1, "State University", 1, 4),
      college(2, "Essex County College", 1, 2),
      college(3, "Beauty School", 3, 1),
      college(4, "Yeshiva Example", 2, 3),
    ],
    new Map([["1", "Essex"]]),
  );
  expect(found.map(({ id, kind, counties }) => [id, kind, counties])).toEqual([
    ["ipeds-1", undefined, ["Essex"]],
    ["ipeds-4", "seminary", []],
  ]);
});
