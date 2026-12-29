import type { Metadata } from "next";
import Link from "next/link";
import { FIELD_GROUPS } from "@/lib/fields";
import { repository } from "@/lib/data/repository";
import { buildSearchIndex } from "@/lib/data/search-index";
import { describeEntry } from "@/lib/entry-education";
import { NOT_CONFIRMED, formatUsd } from "@/lib/format";
import { WAGE_SOURCE_PAGE, wagesFor, type JobWages } from "@/lib/wages";
import { Card, cardLinkClass } from "@/components/ui/card";
import { PageTitle, Section } from "@/components/ui/section";
import { linkClass } from "@/components/ui/styles";

export const metadata: Metadata = {
  title: "Career training",
  description:
    "What people in each job do, what they earn in New Jersey, and how to start.",
};

export default async function TradesPage() {
  const fields = Object.entries(await repository.getTrades());
  const wages = await repository.getOccupations();
  const programs = await buildSearchIndex(repository);

  return (
    <div data-wide>
      <PageTitle>Career training</PageTitle>
      <p className="mt-2 text-lg">
        Compare careers by pay and education, then choose one to see its programs in New Jersey.
        Ready to apply?{" "}
        <Link href="/explore" className={linkClass}>
          Explore all programs
        </Link>
      </p>
      <nav aria-label="Career areas" className="mt-6 flex flex-wrap gap-2">
        {Object.entries(FIELD_GROUPS).map(([group, title]) => (
          <a
            key={group}
            href={`#${group}`}
            className="inline-flex min-h-11 items-center rounded-control border border-edge px-3.5 text-sm font-medium transition-colors hover:bg-sunken"
          >
            {title}
          </a>
        ))}
      </nav>
      {Object.entries(FIELD_GROUPS).map(([group, title]) => (
        <Section key={group} id={group} title={title}>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {fields
              .filter(([, field]) => field.group === group)
              .map(([key, field]) => {
                const jobs = wagesFor(field, wages);
                const hasPrograms = programs.some((p) => p.trades.some((t) => t.key === key));
                return (
                  <Card as="li" tappable key={key} className="sm:p-6">
                    <h3 className="text-xl font-medium">
                      <Link href={`/career-training/${key}`} className={cardLinkClass}>
                        {field.name}
                      </Link>
                    </h3>
                    <p className="mt-1 text-muted">{field.work}</p>
                    {!hasPrograms && <p className="mt-2 text-sm font-medium">No programs listed yet</p>}
                    <JobPay jobs={jobs} />
                  </Card>
                );
              })}
          </ul>
        </Section>
      ))}
      <p className="mt-12 text-sm">
        Median pay means half of workers in that job in New Jersey earn more and
        half earn less. It is not starting pay. Source:{" "}
        <a href={WAGE_SOURCE_PAGE} className={linkClass}>
          U.S. Bureau of Labor Statistics
        </a>
        , May {wages.year}.
      </p>
      <p className="mt-2 text-sm">
        Typical education is what people usually need to start in that job. Some
        jobs also need work experience, longer training or a license. Source:{" "}
        <a href={wages.educationSourceUrl} className={linkClass}>
          U.S. Bureau of Labor Statistics
        </a>
        , {wages.educationYear}.
      </p>
    </div>
  );
}

const yearly = (pay: number | null) => (pay === null ? NOT_CONFIRMED : `${formatUsd(pay)} a year`);

/** A field with several jobs shows each one's pay, because they can differ a lot. */
function JobPay({ jobs }: { jobs: JobWages[] }) {
  if (jobs.length > 1) {
    return (
      <div className="pt-6 text-sm">
        <p className="text-muted">Median pay and typical education</p>
        <dl className="mt-2 divide-y divide-line border-t border-line">
          {jobs.map((job) => (
            <div key={job.soc} className="grid grid-cols-[1fr_auto] gap-x-4 py-2.5">
              <dt className="font-medium">{job.name}</dt>
              <dd className="font-medium">{yearly(job.annualMedian)}</dd>
              <dd className="col-span-2 mt-0.5 text-muted">{describeEntry(job.entry).label}</dd>
            </div>
          ))}
        </dl>
      </div>
    );
  }
  const [job] = jobs;
  return (
    <dl className="grid grid-cols-2 gap-4 pt-6 text-sm">
      <div>
        <dt className="text-muted">Median pay</dt>
        <dd className="mt-0.5 font-medium">{yearly(job?.annualMedian ?? null)}</dd>
      </div>
      <div>
        <dt className="text-muted">Typical education</dt>
        <dd className="mt-0.5 font-medium">
          {job ? describeEntry(job.entry).label : NOT_CONFIRMED}
        </dd>
      </div>
    </dl>
  );
}
