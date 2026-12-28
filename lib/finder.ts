import { FIELD_GROUPS } from "./fields";
import { NO_FILTERS, SCHOOL, type Filters } from "./search";

type Choice = { label: string; filters: Partial<Filters> };
type Question = { title: string; choices: Choice[] };

export const QUESTIONS: Question[] = [
  {
    title: "Are you in high school?",
    choices: Object.entries(SCHOOL).map(([school, label]) => ({ label, filters: { school } })),
  },
  {
    title: "What sounds interesting?",
    choices: [
      { label: "I'm not sure", filters: {} },
      ...Object.entries(FIELD_GROUPS).map(([trade, label]) => ({ label, filters: { trade } })),
      { label: "College classes", filters: { path: "pre_college" } },
    ],
  },
  {
    title: "What about cost?",
    choices: [
      { label: "Show everything", filters: {} },
      { label: "Only free", filters: { cost: "free" } },
      { label: "Get paid to learn", filters: { cost: "paid_to_learn" } },
    ],
  },
];
/** One pick per question: the choice's position, or null if there's no answer yet. */
export type Picks = (number | null)[];
export const START: Picks = [null, 0, 0];

export function toFilters(picks: Picks): Filters {
  const chosen = QUESTIONS.map(({ choices }, i) => (picks[i] === null ? {} : choices[picks[i]].filters));
  return Object.assign({ ...NO_FILTERS }, ...chosen);
}

/** Every set of answers, so the page can count each one ahead of time. */
export function finderFilters(): Filters[] {
  const [school, interest, cost] = QUESTIONS.map(({ choices }) => choices.map((_, i) => i));
  return [null, ...school].flatMap((a) =>
    interest.flatMap((b) => cost.map((c) => toFilters([a, b, c]))),
  );
}
