import Link from "next/link";
import type { License, Occupation, Trades } from "@/lib/data/reference";
import { CATEGORIES, NOT_CONFIRMED, formatUsd } from "@/lib/format";
import { NO_FILTERS, exploreUrl, type ProgramSummary } from "@/lib/search";
import { describeVerified } from "@/lib/verified";
import { WAGE_SOURCE_PAGE } from "@/lib/wages";
import { ProgramCard } from "./program-card";
import { SourceList } from "./source-list";
import { VerifiedBadge } from "./verified-badge";

const linkClass =
  "text-blue-700 underline underline-offset-4 dark:text-blue-400";
const SHOWN_PROGRAMS = 5;

export function TradeDetails({
  tradeKey,
  trade,
  wages,
  wageYear,
  license,
  programs,
  today,
}: {
  tradeKey: string;
  trade: Trades[string];
  wages: Occupation | null;
  wageYear: number;
  license: License;
  programs: ProgramSummary[];
  today: string;
}) {
  return (
    <article>
      <p>
        <Link href="/trades" className={`${linkClass} inline-block py-1`}>
          All trades
        </Link>
      </p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">{trade.name}</h1>
      <p className="mt-2 text-lg">{trade.work}</p>

      <Section title="What it pays in New Jersey">
        <Pay wages={wages} year={wageYear} />
      </Section>

      <Section title="License rules">
        <LicenseRules license={license} today={today} />
      </Section>

      <Section title="Ways to start">
        <WaysToStart programs={programs} />
      </Section>

      <Section title="Programs">
        {programs.length === 0 ? (
          <p>We don&apos;t have any programs for this trade yet.</p>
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

      {license.sources.length > 0 && (
        <Section title="Sources">
          <SourceList sources={license.sources} about="The license rules" />
        </Section>
      )}
      <p className="mt-6">
        See something wrong?{" "}
        <Link href="/report" className={linkClass}>
          Report a mistake
        </Link>
      </p>
    </article>
  );
}

function Pay({ wages, year }: { wages: Occupation | null; year: number }) {
  if (!wages) return <p>{NOT_CONFIRMED}</p>;
  const { annualMedian, hourlyMedian, annual10th, annual90th, employment } = wages;
  const rows: [string, string | null][] = [
    ["Lower pay", annual10th === null ? null : `1 in 10 earns less than ${formatUsd(annual10th)}`],
    ["Higher pay", annual90th === null ? null : `1 in 10 earns more than ${formatUsd(annual90th)}`],
    ["People with this job", employment === null ? null : `About ${employment.toLocaleString("en-US")}`],
  ];
  return (
    <>
      <p className="text-2xl font-semibold">
        {annualMedian === null ? NOT_CONFIRMED : `${formatUsd(annualMedian)} a year`}
      </p>
      {annualMedian !== null && (
        <p>
          This is the middle: half earn more and half earn less.
          {hourlyMedian !== null && ` It's about ${formatUsd(hourlyMedian)} an hour.`}
        </p>
      )}
      <dl className="mt-3 space-y-2">
        {rows.map(([label, value]) => (
          <div key={label} className="sm:flex sm:gap-4">
            <dt className="font-medium sm:w-48 sm:shrink-0">{label}</dt>
            <dd>{value ?? NOT_CONFIRMED}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3">
        <strong>This isn&apos;t starting pay.</strong> It covers new and
        experienced workers, but not people who work for themselves.
      </p>
      <p className="mt-2 text-sm">
        From the{" "}
        <a href={WAGE_SOURCE_PAGE} className={linkClass}>
          U.S. Bureau of Labor Statistics
        </a>
        , May {year}. Its name for this job is &ldquo;{wages.title}.&rdquo;
      </p>
    </>
  );
}

function LicenseRules({ license, today }: { license: License; today: string }) {
  const { rule, name, steps, board, lastVerified } = license;
  return (
    <>
      <p>
        {rule ??
          "We couldn't confirm the rules for this trade. Ask the training program if you'll need a license or certificate."}
      </p>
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
          This is a short version of the law. The state can add rules or change
          them, so check with the {board} before you make plans.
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

/** Only the kinds of programs we list for this trade. */
function WaysToStart({ programs }: { programs: ProgramSummary[] }) {
  const kinds = Object.entries(CATEGORIES).filter(([kind]) =>
    programs.some(({ category }) => category === kind),
  );
  if (kinds.length === 0) return <p>We don&apos;t have any programs for this trade yet.</p>;
  return (
    <dl className="space-y-3">
      {kinds.map(([kind, { label, meaning }]) => (
        <div key={kind} className="sm:flex sm:gap-4">
          <dt className="font-medium sm:w-48 sm:shrink-0">{label}</dt>
          <dd>{meaning}</dd>
        </div>
      ))}
    </dl>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8 border-t border-zinc-200 pt-6 dark:border-zinc-800">
      <h2 className="mb-3 text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}
