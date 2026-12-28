import type { Occupation, OccupationsFile, Trades } from "./data/reference";

/** A page about these figures that people can read. The data file is huge. */
export const WAGE_SOURCE_PAGE = "https://www.bls.gov/oes/tables.htm";

/** A job and its pay. `name` is our short name for it, `title` the official one. */
export type JobWages = Occupation & { name: string };

/**
 * Pay for every job in a field, main job first. A field can cover jobs with very
 * different pay, so always show each one with its name, never one number for all.
 */
export function wagesFor(
  { soc, jobNames }: Trades[string],
  { occupations }: OccupationsFile,
): JobWages[] {
  return Object.keys(soc).flatMap((code) => {
    const job = occupations.find((occupation) => occupation.soc === code);
    return job ? [{ ...job, name: jobNames?.[code] ?? job.title }] : [];
  });
}
