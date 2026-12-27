import type { Occupation, OccupationsFile, Trades } from "./data/reference";

/** A page about these figures that people can read. The data file is huge. */
export const WAGE_SOURCE_PAGE = "https://www.bls.gov/oes/tables.htm";

/** Wages for a trade's main job, which is the first one listed for it. */
export function wagesFor(
  trade: Trades[string],
  { occupations }: OccupationsFile,
): Occupation | null {
  const [mainJob] = Object.keys(trade.soc);
  return occupations.find(({ soc }) => soc === mainJob) ?? null;
}
