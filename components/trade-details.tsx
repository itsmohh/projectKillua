import Link from "next/link";
import type { License, Trades } from "@/lib/data/reference";
import { SHORT_COURSE_WARNING, describeEntry } from "@/lib/entry-education";
import { CATEGORIES, NOT_CONFIRMED, formatUsd } from "@/lib/format";
import type { ProgramSummary } from "@/lib/search";
import { describeVerified } from "@/lib/verified";
import { WAGE_SOURCE_PAGE, type JobWages } from "@/lib/wages";
import { VerifiedBadge } from "./verified-badge";
import { Card } from "@/components/ui/card";
import { FactGrid, type Fact } from "@/components/ui/fact-grid";
import { PageTitle, Section } from "@/components/ui/section";
import { linkClass } from "@/components/ui/styles";

/** Pay, license rules and ways to start: a field's "Learn more" page. */
export function TradeDetails({
  tradeKey,
  trade,
  wages,
  wageYear,
  educationSource,
  license,
  programs,
  today,
}: {
  tradeKey: string;
  trade: Trades[string];
  wages: JobWages[];
  wageYear: number;
  educationSource: { url: string; year: number };
  license: License;
  programs: ProgramSummary[];
  today: string;
}) {
  return (
    <article data-wide>
      <p className="mb-3">
        <Link href={`/career-training/${tradeKey}`} className={`${linkClass} inline-block py-1`}>
          {trade.name} programs
        </Link>
      </p>
      <PageTitle>{trade.name}</PageTitle>
      <p className="mt-3 max-w-3xl text-lg">{trade.work}</p>

      <div className="grid gap-x-16 lg:grid-cols-2">
        <Section title="Pay in New Jersey">
          <Pay wages={wages} year={wageYear} educationSource={educationSource} />
        </Section>

        <div>
          {license.rule !== null && (
            <Section title="License requirements">
              <LicenseRules license={license} today={today} />
            </Section>
          )}

          <Section title="Ways to start">
            <WaysToStart programs={programs} />
          </Section>
        </div>
      </div>

      <p className="mt-12">
        Found an error?{" "}
        <Link href="/report" className={linkClass}>
          Report a mistake
        </Link>
      </p>
    </article>
  );
}

function Pay({
  wages,
  year,
  educationSource,
}: {
  wages: JobWages[];
  year: number;
  educationSource: { url: string; year: number };
}) {
  if (wages.length === 0) return <p>{NOT_CONFIRMED}</p>;
  return (
    <>
      <p>
        Median pay means half of workers earn more and half earn less.{" "}
        <strong>This is not starting pay.</strong> It covers new and experienced
        workers, but not people who are self-employed.
      </p>
      <div className="mt-5 space-y-5">
        {wages.map((job) => (
          <Job key={job.soc} job={job} named={wages.length > 1} />
        ))}
      </div>
      <p className="mt-4 text-sm">
        Pay source:{" "}
        <a href={WAGE_SOURCE_PAGE} className={linkClass}>
          U.S. Bureau of Labor Statistics
        </a>
        , May {year}, for &ldquo;{wages.map(({ title }) => title).join("\u201d and \u201c")}.&rdquo;
        Education source:{" "}
        <a href={educationSource.url} className={linkClass}>
          U.S. Bureau of Labor Statistics
        </a>
        , {educationSource.year}, for the whole country.
      </p>
    </>
  );
}

/** One job's pay, with the education it takes. `named` when the field has several. */
function Job({ job, named }: { job: JobWages; named: boolean }) {
  const { annualMedian, hourlyMedian, annual10th, annual90th, employment } = job;
  const entry = describeEntry(job.entry);
  const facts: Fact[] = [
    ["Lower pay", annual10th === null ? NOT_CONFIRMED : `1 in 10 earns less than ${formatUsd(annual10th)}`],
    ["Higher pay", annual90th === null ? NOT_CONFIRMED : `1 in 10 earns more than ${formatUsd(annual90th)}`],
    ["People with this job", employment === null ? NOT_CONFIRMED : `About ${employment.toLocaleString("en-US")}`],
  ];
  const Heading = named ? "h4" : "h3";
  return (
    <Card>
      {named && <h3 className="text-lg font-medium">{job.name}</h3>}
      <p className={`${named ? "text-3xl" : "text-5xl"} font-medium tracking-[-0.03em]`}>
        {annualMedian === null ? "Pay not confirmed" : `${formatUsd(annualMedian)} a year`}
      </p>
      {annualMedian !== null && (
        <p className="mt-1 text-muted">
          Median pay{hourlyMedian !== null && `, about ${formatUsd(hourlyMedian)} an hour`}
        </p>
      )}
      <Heading className="mt-5 font-semibold">Education and training to start</Heading>
      <p className="mb-5">
        {entry.text}
        {!entry.courseIsEnough && (
          <>
            {" "}
            <strong>{SHORT_COURSE_WARNING}</strong>
          </>
        )}
      </p>
      <FactGrid facts={facts} />
    </Card>
  );
}

function LicenseRules({ license, today }: { license: License; today: string }) {
  const { rule, name, steps, board, sources, lastVerified } = license;
  const law = sources.flatMap((source) => ("url" in source ? [source.url] : []))[0];
  return (
    <>
      <p>{rule}</p>
      {steps !== null && (
        <>
          <h3 className="mt-4 font-semibold">Steps to {name ? `a ${name}` : "the license"}</h3>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            {steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </>
      )}
      {board !== null && (
        <p className="mt-4">
          This is a summary, and requirements can change. Confirm them with the{" "}
          {board}
          {law && (
            <>
              {" "}
              or {law.includes("njleg.state.nj.us") ? "read the" : "see the"}{" "}
              <a href={law} className={linkClass}>
                {law.includes("njleg.state.nj.us") ? "state law" : "state website"}
              </a>
            </>
          )}
          .
        </p>
      )}
      {lastVerified !== null && (
        <p className="mt-3">
          <VerifiedBadge verified={describeVerified(lastVerified, today)} />
        </p>
      )}
    </>
  );
}

/** Only the kinds of programs we list for this field. */
function WaysToStart({ programs }: { programs: ProgramSummary[] }) {
  const kinds = Object.entries(CATEGORIES).filter(([kind]) =>
    programs.some(({ category }) => category === kind),
  );
  if (kinds.length === 0) return <p>No programs are listed for this field yet.</p>;
  return (
    <dl className="space-y-3">
      {kinds.map(([kind, { label, meaning }]) => (
        <div key={kind} className="sm:flex sm:gap-4">
          <dt className="font-semibold sm:w-40 sm:shrink-0">{label}</dt>
          <dd>{meaning}</dd>
        </div>
      ))}
    </dl>
  );
}
