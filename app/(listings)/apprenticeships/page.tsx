import type { Metadata } from "next";
import { ApprenticeshipGuide } from "@/components/apprenticeship-guide";
import { repository } from "@/lib/data/repository";
import { buildSearchIndex } from "@/lib/data/search-index";

export const metadata: Metadata = {
  title: "Apprenticeships explained",
  description:
    "What an apprenticeship is, how it compares with career training and college, what you need, and how to apply in New Jersey.",
};

export default async function ApprenticeshipsPage() {
  return (
    <ApprenticeshipGuide
      facts={await repository.getApprenticeshipFacts()}
      programs={await buildSearchIndex(repository)}
      today={repository.today}
    />
  );
}
