import type { Repository } from "./repository";

/** New Jersey's rule that everyone under 18 needs working papers, in our words. */
export async function workingPapersRule(repository: Repository) {
  const rule = (await repository.getWorkingFacts()).find(({ id }) => id === "working-papers");
  if (!rule) throw new Error('working-under-18.json has no "working-papers"');
  return [rule.text].flat().join(" ");
}
