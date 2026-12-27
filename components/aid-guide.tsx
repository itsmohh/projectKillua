import Link from "next/link";
import type { Aid } from "@/lib/data/reference";
import { COST_LABELS, formatDate } from "@/lib/format";
import { NO_FILTERS, exploreUrl, type ProgramSummary } from "@/lib/search";
import { describeVerified } from "@/lib/verified";
import { SourceList } from "./source-list";
import { VerifiedBadge } from "./verified-badge";
import { Card } from "@/components/ui/card";
import { PageTitle, Section } from "@/components/ui/section";
import { linkClass } from "@/components/ui/styles";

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
    <>
      <PageTitle path="aid">Paying for it</PageTitle>
      <p className="mt-2 text-lg">
        Some training is free, and some even pays you. For the rest, there&apos;s
        aid. Start at the top and work your way down.
      </p>

      <Section path="earn" title="1. Get paid while you learn">
        {cards("earn")}
        <ProgramsLink type="paid_to_learn" programs={programs} />
      </Section>

      <Section path="free" title="2. Look for free training">
        {cards("free_training")}
        <ProgramsLink type="free" programs={programs} />
      </Section>

      <Section title="3. Fill out one aid form">
        <p>
          Most grants start with the FAFSA. If you can&apos;t use it, look at the
          state&apos;s form below it.
        </p>
        {cards("apply")}
      </Section>

      <Section title="4. See which grants you could get">
        {cards("grants")}
      </Section>

      <Section title="5. Think hard before you borrow">
        <p>
          You have to pay a loan back, even if you don&apos;t finish the program.
          Use free training and grants first. Then ask the school these questions:
        </p>
        <ul className="mt-3 list-disc space-y-1 pl-5">
          <li>What&apos;s the full price, with fees, books and tools?</li>
          <li>Which grants can I use here? Not every school takes every grant.</li>
          <li>How much would I still owe after grants?</li>
          <li>What do I owe if I leave early?</li>
        </ul>
      </Section>

      <p className="mt-8">
        We&apos;re not a financial aid office, and rules change. Check the official
        page or ask a school counselor before you make plans.
      </p>
      <p className="mt-3">
        See something wrong?{" "}
        <Link href="/report" className={linkClass}>
          Report a mistake
        </Link>
      </p>
    </>
  );
}

function AidCard({ item, today }: { item: Aid; today: string }) {
  const rows: [string, string | null][] = [
    ["Who can get it", item.who],
    ["What it pays", item.amount],
    ["How to get it", item.how],
  ];
  const deadlines = item.deadlines
    .filter(({ date }) => date >= today)
    .toSorted((a, b) => a.date.localeCompare(b.date));

  return (
    <Card as="article">
      <h3 className="text-xl font-extrabold">{item.name}</h3>
      <p className="mt-1">{item.what}</p>
      <dl className="mt-3 space-y-3">
        {rows.map(
          ([label, value]) =>
            value !== null && (
              <div key={label}>
                <dt className="font-bold">{label}</dt>
                <dd>{value}</dd>
              </div>
            ),
        )}
        {deadlines.length > 0 && (
          <div>
            <dt className="font-bold">Deadlines</dt>
            {deadlines.map(({ label, date }) => (
              <dd key={label}>
                {label}: <strong>{formatDate(date)}</strong>
              </dd>
            ))}
            {item.deadlinesUnderReview && (
              <dd className="mt-2 rounded-control bg-earn p-4 text-ink">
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
      <p className="mt-3">
        <a href={item.url} className={`${linkClass} inline-block py-1`}>
          Official page<span className="sr-only"> for {item.name}</span>
        </a>
      </p>
      <p className="mt-2">
        <VerifiedBadge verified={describeVerified(item.lastVerified, today)} />
      </p>
      <details className="mt-2">
        <summary className="cursor-pointer py-2 font-medium">
          Sources<span className="sr-only"> for {item.name}</span>
        </summary>
        <SourceList sources={item.sources} about="These facts" />
      </details>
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
        See {count} &ldquo;{COST_LABELS[type]}&rdquo; {count === 1 ? "program" : "programs"} on our site
      </Link>
    </p>
  );
}
