import Link from "next/link";
import type { Aid } from "@/lib/data/reference";
import { COST_LABELS, formatDate } from "@/lib/format";
import { NO_FILTERS, exploreUrl, type ProgramSummary } from "@/lib/search";
import { describeVerified } from "@/lib/verified";
import { VerifiedBadge } from "./verified-badge";
import { Card } from "@/components/ui/card";
import { PageTitle, Section } from "@/components/ui/section";
import { linkClass } from "@/components/ui/styles";

/** The parts of the page, cheapest first. Each id matches a section below. */
const STEPS = [
  ["paid-training", "Paid training"],
  ["free-training", "Free training"],
  ["applications", "Financial aid applications"],
  ["grants", "Grants"],
  ["loans", "Loans"],
];

export function AidGuide({
  aid,
  programs,
  today,
}: {
  aid: Aid[];
  programs: ProgramSummary[];
  today: string;
}) {
  const cards = (group: Aid["group"]) => (
    <ul className="mt-4 space-y-4">
      {aid
        .filter((item) => item.group === group)
        .map((item) => (
          <li key={item.id}>
            <AidCard item={item} today={today} />
          </li>
        ))}
    </ul>
  );

  return (
    <div data-wide>
      <PageTitle>Paying for it</PageTitle>
      <p className="mt-3 max-w-3xl text-lg">
        Compare the ways to pay for training or college in New Jersey, starting
        with the options that cost the least.
      </p>

      <div className="lg:grid lg:grid-cols-[14rem_1fr] lg:gap-x-16">
        <nav
          aria-label="On this page"
          className="mt-8 lg:sticky lg:top-8 lg:mt-16 lg:self-start"
        >
          <h2 className="mb-1 text-sm text-muted">On this page</h2>
          <ol>
            {STEPS.map(([id, title]) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  className="inline-block py-1.5 font-medium underline-offset-4 hover:text-primary hover:underline"
                >
                  {title}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <div>
          <Section id="paid-training" title="Paid training">
            {cards("earn")}
            <ProgramsLink type="paid_to_learn" programs={programs} />
            <p>
              <Link href="/apprenticeships" className={`${linkClass} inline-block py-2`}>
                How apprenticeships work
              </Link>
            </p>
          </Section>

          <Section id="free-training" title="Free training">
            {cards("free_training")}
            <ProgramsLink type="free" programs={programs} />
          </Section>

          <Section id="applications" title="Financial aid applications">
            <p>
              Most grants start with the FAFSA. If you aren&apos;t eligible to file it,
              see the state application below.
            </p>
            {cards("apply")}
          </Section>

          <Section id="grants" title="Grants">
            {cards("grants")}
          </Section>

          <Section id="loans" title="Loans">
            <p>
              Loans must be repaid, even if you don&apos;t finish the program. Consider
              free training and grants first, and ask the school:
            </p>
            <ul className="mt-3 list-disc space-y-1 pl-5">
              <li>What is the full price, including fees, books and tools?</li>
              <li>Which grants does the school accept?</li>
              <li>How much is left to pay after grants?</li>
              <li>What would I owe if I leave early?</li>
            </ul>
          </Section>

          <p className="mt-8">
            This page is general information, not financial aid advice. Rules change,
            so confirm the details on the official page or with a school counselor.
          </p>
          <p className="mt-3">
            Found an error?{" "}
            <Link href="/report" className={linkClass}>
              Report a mistake
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

const rowClass = "sm:grid sm:grid-cols-[8rem_1fr] sm:gap-x-6";
const labelClass = "font-medium max-sm:text-sm max-sm:text-muted";

function AidCard({ item, today }: { item: Aid; today: string }) {
  const rows: [string, string | null][] = [
    ["Eligibility", item.who],
    ["Amount", item.amount],
    ["How to apply", item.how],
  ];
  const deadlines = item.deadlines
    .filter(({ date }) => date >= today)
    .toSorted((a, b) => a.date.localeCompare(b.date));

  return (
    <Card as="article" className="sm:p-6">
      <h3 className="text-xl font-medium">{item.name}</h3>
      <p className="mt-1">{item.what}</p>
      <dl className="mt-5 space-y-3">
        {rows.map(
          ([label, value]) =>
            value !== null && (
              <div key={label} className={rowClass}>
                <dt className={labelClass}>{label}</dt>
                <dd>{value}</dd>
              </div>
            ),
        )}
        {deadlines.length > 0 && (
          <div className={rowClass}>
            <dt className={labelClass}>Deadlines</dt>
            {deadlines.map(({ label, date }) => (
              <dd key={label} className="sm:col-start-2">
                {label}: <strong>{formatDate(date)}</strong>
              </dd>
            ))}
            {item.deadlinesUnderReview && (
              <dd className="mt-2 sm:col-start-2 rounded-control bg-sunken p-4">
                These are the dates the state posted as of {formatDate(item.lastVerified)}. The
                state says it may review deadlines because its aid website is down, so check{" "}
                <a
                  href="https://www.hesaa.org/Pages/StateApplicationDeadlines.aspx"
                  className="underline underline-offset-4"
                >
                  hesaa.org
                </a>{" "}
                before you apply.
              </dd>
            )}
          </div>
        )}
      </dl>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-t border-line pt-3">
        <a href={item.url} className={`${linkClass} inline-block py-1`}>
          Official page<span className="sr-only"> for {item.name}</span>
        </a>
        <VerifiedBadge verified={describeVerified(item.lastVerified, today)} />
      </div>
    </Card>
  );
}

function ProgramsLink({
  type,
  programs,
}: {
  type: "free" | "paid_to_learn";
  programs: ProgramSummary[];
}) {
  const count = programs.filter(({ cost }) => cost === type).length;
  if (count === 0) return null;
  return (
    <p className="mt-4">
      <Link
        href={exploreUrl({ ...NO_FILTERS, cost: type })}
        className={`${linkClass} inline-block py-2`}
      >
        See {count} &ldquo;{COST_LABELS[type]}&rdquo; {count === 1 ? "program" : "programs"}
      </Link>
    </p>
  );
}
