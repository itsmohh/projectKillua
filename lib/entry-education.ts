import type { EntryNeeds } from "./data/reference";

/** Each education level BLS uses, as a short label and in a sentence. */
const EDUCATION: Record<EntryNeeds["education"], { label: string; sentence: string }> = {
  "Doctoral or professional degree": asksFor("Doctoral or professional degree", "a doctoral or professional degree"),
  "Master's degree": asksFor("Master's degree", "a master's degree"),
  "Bachelor's degree": asksFor("Bachelor's degree", "a bachelor's degree"),
  "Associate's degree": asksFor("Associate's degree", "an associate's degree"),
  "Postsecondary nondegree award": asksFor(
    "Training certificate",
    "a certificate from a training program after high school",
  ),
  "Some college, no degree": asksFor("Some college", "some college courses, but not a degree"),
  "High school diploma or equivalent": asksFor(
    "High school diploma or GED",
    "a high school diploma or GED",
  ),
  "No formal educational credential": {
    label: "No diploma required",
    sentence: "Many jobs in this field don't ask for a diploma or degree.",
  },
};

function asksFor(label: string, what: string) {
  return { label, sentence: `Many jobs in this field ask for ${what}.` };
}

const EXPERIENCE: Record<EntryNeeds["experience"], string | null> = {
  "5 years or more": "They also usually ask for at least 5 years of work in a related job.",
  "Less than 5 years": "They also usually ask for some work experience in a related job.",
  None: null,
};

const TRAINING: Record<EntryNeeds["training"], string | null> = {
  "Internship/residency": "New workers usually complete an internship or residency.",
  Apprenticeship: "New workers usually train through an apprenticeship, which often takes 3 to 5 years.",
  "Long-term on-the-job training": "New workers usually train on the job for more than a year.",
  "Moderate-term on-the-job training": "New workers usually train on the job for 1 month to 1 year.",
  "Short-term on-the-job training": "New workers usually train on the job for up to a month.",
  None: null,
};

/** Levels someone can reach with a certificate course or less. */
const COURSE_IS_ENOUGH = new Set<EntryNeeds["education"]>([
  "Postsecondary nondegree award",
  "High school diploma or equivalent",
  "No formal educational credential",
]);
const LONG_TRAINING = new Set<EntryNeeds["training"]>([
  "Internship/residency",
  "Apprenticeship",
  "Long-term on-the-job training",
]);

export const SHORT_COURSE_WARNING =
  "A short course alone usually isn't enough for a job at this pay.";

/**
 * What people usually need to start in a job, in plain words. `courseIsEnough`
 * is false when BLS says the job usually takes college, related experience, or
 * more than a year of training. The page must then say so (see CLAUDE.md).
 */
export function describeEntry({ education, experience, training }: EntryNeeds) {
  const { label, sentence } = EDUCATION[education];
  return {
    label: training === "Apprenticeship" ? `${label}, then an apprenticeship` : label,
    text: [sentence, EXPERIENCE[experience], TRAINING[training]].filter(Boolean).join(" "),
    courseIsEnough:
      COURSE_IS_ENOUGH.has(education) && experience === "None" && !LONG_TRAINING.has(training),
  };
}
