import {
  ENTRY_EDUCATION,
  ENTRY_EXPERIENCE,
  ENTRY_TRAINING,
  type EntryNeeds,
} from "../data/reference";

/**
 * What people usually need to start in each job: education, related work
 * experience and training after they're hired. From BLS's Employment
 * Projections, which cover the whole country. The terms are defined at
 * https://www.bls.gov/emp/documentation/definitions.htm
 */
export const BLS_EDUCATION_PAGE =
  "https://www.bls.gov/emp/tables/education-and-training-by-occupation.htm";

/**
 * Reads the table from the page's text, which has one cell per line. Throws on
 * anything unexpected, so bad data is never saved.
 */
export function parseEducation(pageText: string, titles: Map<string, string>) {
  const year = /Education and training assignments by detailed occupation, (\d{4})/.exec(pageText)?.[1];
  if (!year) throw new Error("The BLS education table's title changed");

  const lines = pageText.split("\n");
  const needs = new Map<string, EntryNeeds>();
  for (const [soc, title] of titles) {
    const row = lines.indexOf(soc);
    if (row < 1) throw new Error(`The BLS education table has no row for ${title} (${soc})`);
    if (lines[row - 1].toLowerCase() !== title.toLowerCase()) {
      throw new Error(`The BLS education table calls ${soc} "${lines[row - 1]}", not "${title}"`);
    }
    const read = <T extends string>(offset: number, allowed: readonly T[]): T => {
      const cell = lines[row + offset];
      const match = allowed.find((value) => value === cell);
      if (!match) throw new Error(`The BLS education table has "${cell}" for ${title}`);
      return match;
    };
    needs.set(soc, {
      education: read(1, ENTRY_EDUCATION),
      experience: read(2, ENTRY_EXPERIENCE),
      training: read(3, ENTRY_TRAINING),
    });
  }
  return { year: Number(year), needs };
}
