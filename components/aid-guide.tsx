import Link from "next/link";
import type { Aid } from "@/lib/data/reference";
import { COST_LABELS, formatDate } from "@/lib/format";
import { NO_FILTERS, exploreUrl, type ProgramSummary } from "@/lib/search";
import { describeVerified } from "@/lib/verified";
import { SourceList } from "./source-list";
import { VerifiedBadge } from "./verified-badge";

const linkClass =
  "text-blue-700 underline underline-offset-4 dark:text-blue-400";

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
      <h1 className="text-3xl font-semibold tracking-tight">Paying for it</h1>
      <p className="mt-2 text-lg">
        Some training is free, and some even pays you. For the rest, there&apos;s
        aid. Start at the top and work your way down.
      </p>

      <Section title="1. Get paid while you learn">
        {cards("earn")}
        <ProgramsLink type="paid_to_learn" programs={programs} />
      </Section>

      <Section title="2. Look for free training">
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
    <article className="rounded-xl border border-zinc-300 p-4 dark:border-zinc-700">
      <h3 className="text-lg font-semibold">{item.name}</h3>
      <p className="mt-1">{item.what}</p>
      <dl className="mt-3 space-y-3">
        {rows.map(
          ([label, value]) =>
            value !== null && (
              <div key={label}>
                <dt className="font-medium">{label}</dt>
                <dd>{value}</dd>
              </div>
            ),
        )}
        {deadlines.length > 0 && (
          <div>
            <dt className="font-medium">Deadlines</dt>
            {deadlines.map(({ label, date }) => (
              <dd key={label}>
                {label}: <strong>{formatDate(date)}</strong>
              </dd>
            ))}
            {item.deadlinesUnderReview && (
              <dd className="mt-2 rounded-lg bg-amber-200 p-3 text-amber-950 dark:bg-amber-950 dark:text-amber-200">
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
    </article>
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

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8 border-t border-zinc-200 pt-6 dark:border-zinc-800">
      <h2 className="mb-3 text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}
