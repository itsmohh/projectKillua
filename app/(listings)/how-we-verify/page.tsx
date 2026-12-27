import type { Metadata } from "next";
import Link from "next/link";
import { ContactLink } from "@/components/contact-link";
import { VerifiedBadge } from "@/components/verified-badge";
import { CONTACT_EMAIL } from "@/lib/contact";
import {
  CONFIRMATION_MONTHS,
  FRESH_DAYS,
  LOW_COST_MAX_USD,
  STALE_DAYS,
} from "@/lib/data/limits";
import { repository } from "@/lib/data/repository";
import { COST_LABELS, NOT_CONFIRMED, formatStatus, formatUsd } from "@/lib/format";
import { CRAWLER_NAME } from "@/lib/site";
import { describeVerified } from "@/lib/verified";
import { PageTitle, Section } from "@/components/ui/section";
import { linkClass } from "@/components/ui/styles";

export const metadata: Metadata = {
  title: "How we verify",
  description:
    "Where our program facts come from, how we check them, what our labels mean, and how our web crawler works.",
};

export default async function HowWeVerifyPage() {
  const programs = await repository.listPrograms();
  const fresh = programs.filter(
    ({ lastVerified }) =>
      lastVerified !== null &&
      describeVerified(lastVerified, repository.today).level === "fresh",
  );

  return (
    <article className="leading-7">
      <header>
        <PageTitle>How we verify</PageTitle>
        <p className="mt-2 text-lg">
          Decisions about training and college depend on accurate information. This
          page explains how we check ours.
        </p>
        {programs.length > 0 && (
          <p className="mt-4 rounded-control bg-sunken p-4 font-medium">
            {fresh.length} of our {programs.length} programs were checked in the
            last {FRESH_DAYS} days.
          </p>
        )}
      </header>

      <Section title="Summary">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            Every fact is checked against its official source, and a person
            reviews before anything goes live.
          </li>
          <li>Listings link to the program&apos;s official website, so you can check the details.</li>
          <li>
            If we can&apos;t confirm something, we say so and link to the
            program&apos;s website. We don&apos;t guess.
          </li>
          <li>Every program shows the date we last checked it.</li>
          <li>
            A person approves every new program and every change to cost,
            deadlines or eligibility.
          </li>
        </ul>
      </Section>

      <Section title="Where our facts come from">
        <p>We use these sources:</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>Government websites and data</li>
          <li>The program&apos;s own website</li>
          <li>Written answers from the program</li>
        </ul>
        <p>
          We don&apos;t use forums, review sites or &ldquo;best school&rdquo;
          lists. We use some government lists only to find programs. Then we
          check the facts on the program&apos;s own site.
        </p>
      </Section>

      <Section title="How we check a program">
        <ol className="list-decimal space-y-2 pl-5">
          <li>
            <strong>Automated tools read the official page</strong> and pull out
            the facts.
          </li>
          <li>
            <strong>The source is saved.</strong> For each fact, we keep the web
            address, the date and a short quote that supports it.
          </li>
          <li>
            <strong>A separate computer check opens the page again.</strong> It
            makes sure the quote is really there, and that costs, ages and
            deadlines match it.
          </li>
          <li>
            <strong>Facts that fail are taken out.</strong> If a program loses
            something important, like its cost, we don&apos;t list it.
          </li>
          <li>
            <strong>A person approves it.</strong> That goes for every new
            program and every change to cost, deadlines or eligibility.
          </li>
        </ol>
        <p>
          Sometimes a program answers our questions in writing. A computer
          can&apos;t check that, so we keep the job title of the person who
          answered, the date and their exact words on file. An answer counts for{" "}
          {CONFIRMATION_MONTHS} months. Then we ask again.
        </p>
      </Section>

      <Section title="What the “Last verified” badge means" id="badge">
        <p>
          It&apos;s the last day our computer check found the quote behind every
          fact we list for that program.
        </p>
        <ul className="space-y-3">
          <BadgeRow daysAgo={0}>
            Checked in the last {FRESH_DAYS} days.
          </BadgeRow>
          <BadgeRow daysAgo={FRESH_DAYS + 1}>
            Checked {FRESH_DAYS + 1} to {STALE_DAYS} days ago.
          </BadgeRow>
          <BadgeRow daysAgo={STALE_DAYS + 1}>
            Checked more than {STALE_DAYS} days ago. Confirm the
            details on the program&apos;s website.
          </BadgeRow>
        </ul>
        <p>
          The badge is about facts, not quality. It doesn&apos;t mean that we
          recommend a program, or that it&apos;s right for you.
        </p>
      </Section>

      <Section title="What our labels mean">
        <h3 className="font-semibold">Cost</h3>
        <Terms
          rows={[
            [COST_LABELS.paid_to_learn, "You earn money while you train."],
            [COST_LABELS.free, "You don't pay tuition. If there are other costs we know about, we list them."],
            [
              COST_LABELS.low_cost,
              `${formatUsd(LOW_COST_MAX_USD)} or less for the whole program, or for one college class. We always show the price.`,
            ],
            [
              COST_LABELS.paid,
              "It costs more than that, or we couldn't confirm the price. Financial aid might lower it.",
            ],
          ]}
        />
        <h3 className="pt-3 font-semibold">Applications</h3>
        <Terms
          rows={[
            [
              formatStatus("open"),
              "The program's site says you can apply now, or gave an opening date that has passed.",
            ],
            [formatStatus("upcoming"), "Applications haven't started for that term."],
            [
              formatStatus("unknown"),
              "The site doesn't clearly say if you can apply right now, so we don't guess.",
            ],
            [
              formatStatus("closed"),
              "The deadline has passed, the program has ended, or it stopped taking applications early.",
            ],
          ]}
        />
        <h3 className="pt-3 font-semibold">Missing facts</h3>
        <Terms
          rows={[
            [
              NOT_CONFIRMED,
              "The official sources we checked don't give this information. Check the program's website or contact the program.",
            ],
          ]}
        />
      </Section>

      <Section title="Limitations">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Programs change.</strong> A cost or deadline can change the
            day after we check it.
          </li>
          <li>
            <strong>We can make mistakes.</strong> The computer check proves that
            the words are on the page. It can&apos;t prove we understood them.
          </li>
          <li>
            <strong>We don&apos;t list every program.</strong> A program that
            isn&apos;t listed may still be a good option.
          </li>
        </ul>
        <p>
          Always confirm the cost and deadline with the program before you apply
          or pay for anything. If you find an error, please{" "}
          <Link href="/report" className={linkClass}>
            report it
          </Link>
          .
        </p>
      </Section>

      <Section title="Payment and sponsorship">
        <p>
          Programs can&apos;t pay to be listed or to change what we say about
          them. Any sponsored placement will always be clearly labeled.
        </p>
        <p>
          <Link href="/explore" className={linkClass}>
            Explore programs
          </Link>
        </p>
      </Section>

      {CONTACT_EMAIL && (
        <Section title="Questions">
          <p>
            Email us at <ContactLink email={CONTACT_EMAIL} />. To tell us about a
            wrong fact, you can also{" "}
            <Link href="/report" className={linkClass}>
              report a mistake
            </Link>{" "}
            without sharing your email.
          </p>
        </Section>
      )}

      <Section title="For website owners: our crawler" id="crawler">
        <p>
          A crawler is a program that reads web pages. Ours is called{" "}
          <code className="break-words font-semibold">{CRAWLER_NAME}</code>. It
          reads public pages about training and college programs in New Jersey, so
          we can list them correctly and link to them.
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>It follows the rules in your robots.txt file.</li>
          <li>It asks your site for one page at a time, at most once a second.</li>
          <li>It doesn&apos;t log in, fill out forms or collect personal information.</li>
        </ul>
        <p>To keep it off your site, add this to your robots.txt file:</p>
        <pre className="overflow-x-auto rounded-control bg-sunken p-4 text-sm">
          {`User-agent: ${CRAWLER_NAME}\nDisallow: /`}
        </pre>
        {CONTACT_EMAIL && (
          <p>
            Questions about the crawler, or a problem with it? Email{" "}
            <ContactLink email={CONTACT_EMAIL} />.
          </p>
        )}
      </Section>
    </article>
  );
}

/** An example of the badge a program would have if we checked it that long ago. */
function BadgeRow({
  daysAgo,
  children,
}: {
  daysAgo: number;
  children: React.ReactNode;
}) {
  const checked = new Date(Date.parse(repository.today) - daysAgo * 86_400_000)
    .toISOString()
    .slice(0, 10);
  return (
    <li>
      <VerifiedBadge verified={describeVerified(checked, repository.today)} />
      <p className="mt-1">{children}</p>
    </li>
  );
}

function Terms({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="space-y-3">
      {rows.map(([term, meaning]) => (
        <div key={term} className="sm:flex sm:gap-4">
          <dt className="font-bold sm:w-48 sm:shrink-0">{term}</dt>
          <dd>{meaning}</dd>
        </div>
      ))}
    </dl>
  );
}
