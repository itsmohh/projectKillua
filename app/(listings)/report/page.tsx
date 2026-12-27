import type { Metadata } from "next";
import { ReportForm } from "@/components/report-form";
import { repository } from "@/lib/data/repository";
import { PageTitle } from "@/components/ui/section";

export const metadata: Metadata = {
  title: "Report a mistake",
  description: "Tell us if a cost, date or other fact on the site is wrong.",
};

export default async function ReportPage() {
  const programs = await repository.listPrograms();
  const options = await Promise.all(
    programs.map(async ({ slug, title, providerSlug }) => {
      const provider = await repository.getProvider(providerSlug);
      return { slug, label: provider ? `${title} (${provider.name})` : title };
    }),
  );
  options.sort((a, b) => a.label.localeCompare(b.label));

  return (
    <>
      <PageTitle>Report a mistake</PageTitle>
      <p className="mt-2 text-lg">
        If a cost, date or link is incorrect, let us know. We&apos;ll check it
        against the program&apos;s official source.
      </p>
      <ReportForm options={options} />
    </>
  );
}
