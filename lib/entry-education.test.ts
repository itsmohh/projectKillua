import { describe, expect, it } from "vitest";
import type { EntryNeeds } from "./data/reference";
import { describeEntry } from "./entry-education";

const certificate: EntryNeeds = {
  education: "Postsecondary nondegree award",
  experience: "None",
  training: "None",
};

describe("describeEntry", () => {
  it.each<[string, Partial<EntryNeeds>, boolean]>([
    ["a certificate", {}, true],
    ["a diploma and a few months of training", { education: "High school diploma or equivalent", training: "Moderate-term on-the-job training" }, true],
    ["some college", { education: "Some college, no degree" }, false],
    ["a bachelor's degree", { education: "Bachelor's degree" }, false],
    ["related experience", { experience: "Less than 5 years" }, false],
    ["an apprenticeship", { training: "Apprenticeship" }, false],
    ["more than a year of training", { training: "Long-term on-the-job training" }, false],
  ])("knows if a short course is enough for %s", (_name, change, enough) => {
    expect(describeEntry({ ...certificate, ...change }).courseIsEnough).toBe(enough);
  });

  it("adds the apprenticeship to the short label", () => {
    expect(
      describeEntry({ ...certificate, education: "High school diploma or equivalent", training: "Apprenticeship" }).label,
    ).toBe("High school diploma or GED, then an apprenticeship");
  });

  it("puts education, experience and training together", () => {
    expect(
      describeEntry({ education: "Bachelor's degree", experience: "Less than 5 years", training: "None" }).text,
    ).toBe(
      "Many jobs in this field ask for a bachelor's degree. They also usually ask for some work experience in a related job.",
    );
  });
});
