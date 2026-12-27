import type { Metadata } from "next";
import { AidGuide } from "@/components/aid-guide";
import { repository } from "@/lib/data/repository";
import { buildSearchIndex } from "@/lib/data/search-index";

export const metadata: Metadata = {
  title: "Paying for it",
  description:
    "Free training, paid training, and grants for college or job training in New Jersey, with who can get each one and how to apply.",
};

export default async function PayingForItPage() {
  return (
    <AidGuide
      aid={await repository.getAid()}
      programs={await buildSearchIndex(repository)}
      today={repository.today}
    />
  );
}
