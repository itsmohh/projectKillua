import Link from "next/link";
import type { License, Occupation, Trades } from "@/lib/data/reference";
import { SHORT_COURSE_WARNING, describeEntry } from "@/lib/entry-education";
import { CATEGORIES, NOT_CONFIRMED, formatUsd } from "@/lib/format";
import { NO_FILTERS, exploreUrl, type ProgramSummary } from "@/lib/search";
import { describeVerified } from "@/lib/verified";
import { WAGE_SOURCE_PAGE } from "@/lib/wages";
import { ProgramCard } from "./program-card";
import { VerifiedBadge } from "./verified-badge";
import { Card } from "@/components/ui/card";
import { FactGrid, type Fact } from "@/components/ui/fact-grid";
import { PageTitle, Section } from "@/components/ui/section";
import { linkClass } from "@/components/ui/styles";

const SHOWN_PROGRAMS = 5;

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
  wages: Occupation | null;
  wageYear: number;
  educationSource: { url: string; year: number };
  license: License;
  programs: ProgramSummary[];
  today: string;
}) {
  return (
    <article>
      <p className="mb-3">
        <Link href="/career-training" className={`${linkClass} inline-block py-1`}>
          All career training
        </Link>
      </p>
      <PageTitle path="trades">{trade.name}</PageTitle>
      <p className="mt-2 text-lg">{trade.work}</p>

      <Section title="Pay in New Jersey">
        <Pay wages={wages} year={wageYear} educationSource={educationSource} />
      </Section>

      {license.rule !== null && (
        <Section title="License requirements">
          <LicenseRules license={license} today={today} />
        </Section>
      )}

      <Section title="Ways to start">
        <WaysToStart programs={programs} />
      </Section>

      <Section title="Programs">
        {programs.length === 0 ? (
          <p>No programs are listed for this field yet.</p>
        ) : (
          <>
            <ul className="space-y-4">
              {programs.slice(0, SHOWN_PROGRAMS).map((program) => (
                <li key={program.slug}>
                  <ProgramCard program={program} heading="h3" />
                </li>
              ))}
            </ul>
            {programs.length > SHOWN_PROGRAMS && (
              <p className="mt-4">
                <Link
                  href={exploreUrl({ ...NO_FILTERS, trade: tradeKey })}
                  className={`${linkClass} inline-block py-2`}
                >
                  See all {programs.length} programs
                </Link>
              </p>
            )}
          </>
        )}
      </Section>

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
  wages: Occupation | null;
  year: number;
  educationSource: { url: string; year: number };
}) {
  if (!wages) return <p>{NOT_CONFIRMED}</p>;
  const { annualMedian, hourlyMedian, annual10th, annual90th, employment } = wages;
  const entry = describeEntry(wages.entry);
  const facts: Fact[] = [
    ["Lower pay", annual10th === null ? NOT_CONFIRMED : `1 in 10 earns less than ${formatUsd(annual10th)}`],
    ["Higher pay", annual90th === null ? NOT_CONFIRMED : `1 in 10 earns more than ${formatUsd(annual90th)}`],
    ["People with this job", employment === null ? NOT_CONFIRMED : `About ${employment.toLocaleString("en-US")}`],
  ];
  return (
    <>
      <p className="font-display text-3xl font-extrabold">
        {annualMedian === null ? NOT_CONFIRMED : `${formatUsd(annualMedian)} a year`}
      </p>
      {annualMedian !== null && (
        <p>
          Median pay: half of workers earn more and half earn less.
          {hourlyMedian !== null && ` This is about ${formatUsd(hourlyMedian)} an hour.`}
        </p>
      )}
      <h3 className="mt-5 font-bold">Education and training to start</h3>
      <p>
        {entry.text}
        {!entry.courseIsEnough && (
          <>
            {" "}
            <strong>{SHORT_COURSE_WARNING}</strong>
          </>
        )}
      </p>
      <Card className="mt-5">
        <FactGrid facts={facts} />
      </Card>
      <p className="mt-3">
        <strong>This is not starting pay.</strong> It covers new and
        experienced workers, but not people who are self-employed.
      </p>
      <p className="mt-2 text-sm">
        Pay source:{" "}
        <a href={WAGE_SOURCE_PAGE} className={linkClass}>
          U.S. Bureau of Labor Statistics
        </a>
        , May {year}, for &ldquo;{wages.title}.&rdquo;
        Education source:{" "}
        <a href={educationSource.url} className={linkClass}>
          U.S. Bureau of Labor Statistics
        </a>
        , {educationSource.year}, for the whole country.
      </p>
    </>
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
          <dt className="font-bold sm:w-48 sm:shrink-0">{label}</dt>
          <dd>{meaning}</dd>
        </div>
      ))}
    </dl>
  );
}
