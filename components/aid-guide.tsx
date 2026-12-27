import Link from "next/link";
import type { Aid } from "@/lib/data/reference";
import { COST_LABELS, formatDate } from "@/lib/format";
import { NO_FILTERS, exploreUrl, type ProgramSummary } from "@/lib/search";
import { describeVerified } from "@/lib/verified";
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
        Compare the ways to pay for training or college in New Jersey, starting
        with the options that cost the least.
      </p>

      <Section path="earn" title="1. Paid training">
        {cards("earn")}
        <ProgramsLink type="paid_to_learn" programs={programs} />
      </Section>

      <Section path="free" title="2. Free training">
        {cards("free_training")}
        <ProgramsLink type="free" programs={programs} />
      </Section>

      <Section title="3. Financial aid applications">
        <p>
          Most grants start with the FAFSA. If you aren&apos;t eligible to file it,
          see the state application below.
        </p>
        {cards("apply")}
      </Section>

      <Section title="4. Grants">
        {cards("grants")}
      </Section>

      <Section title="5. Loans">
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
    </>
  );
}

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
