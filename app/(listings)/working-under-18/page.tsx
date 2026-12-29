import type { Metadata } from "next";
import { WorkingGuide } from "@/components/working-guide";
import { repository } from "@/lib/data/repository";

export const metadata: Metadata = {
  title: "Working under 18 in New Jersey",
  description:
    "Working papers, hours, breaks, pay and the jobs you can do at 14 to 17 in New Jersey, from the state Department of Labor.",
};

export default async function WorkingUnder18Page() {
  const programs = await repository.listPrograms();
  return (
    <WorkingGuide
      facts={await repository.getWorkingFacts()}
      hasJobs={programs.some(({ category }) => category === "summer_job")}
      today={repository.today}
    />
  );
}
