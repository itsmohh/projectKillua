import type { Source } from "../data/schema";
import type { GetPage } from "./crawler";
import { checkSource, checkValue, type Problem } from "./verify";

/**
 * Checks license rules and aid programs like a program's facts: each quote has
 * to be on its page, and give every number we use. Nothing is blanked if one
 * fails. A person looks at the official page instead.
 */
export async function verifyReference<
  T extends { sources: Source[]; lastVerified: string | null },
>(
  record: T,
  facts: Record<string, unknown>,
  getPage: GetPage,
  today: string,
): Promise<{ problems: Problem[]; record: T }> {
  const checked = [];
  for (const source of record.sources) {
    checked.push(await checkSource(source, getPage, [], today));
  }

  const problems: Problem[] = checked.flatMap((c) =>
    c.state === "ok" ? [] : [{ fact: c.source.supports.join(", "), reason: c.reason }],
  );
  for (const [fact, value] of Object.entries(facts)) {
    const good = checked
      .filter((c) => c.state === "ok")
      .filter((c) => c.source.supports.includes(fact));
    const reason = checkValue(fact, value, good);
    if (reason !== null) problems.push({ fact, reason });
  }
  if (problems.length > 0 || record.sources.length === 0) return { problems, record };

  return {
    problems,
    record: {
      ...record,
      sources: record.sources.map((source) =>
        source.sourceType === "webpage" ? { ...source, retrievedAt: today } : source,
      ),
      lastVerified: today,
    },
  };
}
