import { licenseFacts, type License } from "../data/reference";
import type { GetPage } from "./crawler";
import { checkSource, checkValue, type Problem } from "./verify";

/**
 * Checks a trade's license rules like a program's facts: each quote has to be on
 * its page, and give every number we use. Nothing is blanked if one fails. A
 * person looks at the state's page instead.
 */
export async function verifyLicense(
  license: License,
  getPage: GetPage,
  today: string,
): Promise<{ problems: Problem[]; license: License }> {
  const checked = [];
  for (const source of license.sources) {
    checked.push(await checkSource(source, getPage, [], today));
  }

  const problems: Problem[] = checked.flatMap((c) =>
    c.state === "ok" ? [] : [{ fact: c.source.supports.join(", "), reason: c.reason }],
  );
  for (const fact of licenseFacts(license)) {
    const good = checked.filter((c) => c.state === "ok" && c.source.supports.includes(fact));
    const reason = checkValue(
      fact,
      license[fact as "rule" | "name" | "steps" | "board"],
      good.filter((c) => c.state === "ok"),
    );
    if (reason !== null) problems.push({ fact, reason });
  }
  if (problems.length > 0 || license.sources.length === 0) return { problems, license };

  return {
    problems,
    license: {
      ...license,
      sources: license.sources.map((source) =>
        source.sourceType === "webpage" ? { ...source, retrievedAt: today } : source,
      ),
      lastVerified: today,
    },
  };
}
