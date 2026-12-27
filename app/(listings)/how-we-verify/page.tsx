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

export const metadata: Metadata = {
  title: "How we verify",
  description:
    "Where our program facts come from, how we check them, what our labels mean, and how our web crawler works.",
};

const linkClass =
  "text-blue-700 underline underline-offset-4 dark:text-blue-400";

export default async function HowWeVerifyPage() {
  const programs = await repository.listPrograms();
  const fresh = programs.filter(
    ({ lastVerified }) =>
      lastVerified !== null &&
      describeVerified(lastVerified, repository.today).level === "fresh",
  );

  return (
    <article className="space-y-10 leading-7">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">How we verify</h1>
        <p className="mt-2 text-lg">
          Choosing what to do after high school is a big deal. You should be able
          to trust the facts you use, and check them yourself.
        </p>
        {programs.length > 0 && (
          <p className="mt-4 rounded-lg bg-zinc-100 p-4 font-medium dark:bg-zinc-900">
            {fresh.length} of our {programs.length} programs were checked in the
            last {FRESH_DAYS} days.
          </p>
        )}
      </header>

      <Section title="The short version">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            Every fact is checked against its official source, and a person
            reviews before anything goes live.
          </li>
          <li>You can see the source of every fact.</li>
          <li>If we can&apos;t confirm something, we say so. We don&apos;t guess.</li>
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
            <strong>The exact words are saved.</strong> Each fact needs a short
            quote that backs it up. You can read the quotes under
            &ldquo;Sources&rdquo; on each program page.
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
          can&apos;t check that, so we show the job title of the person who
          answered, the date, and their exact words. An answer counts for{" "}
          {CONFIRMATION_MONTHS} months. Then we have to ask again.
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
            Checked more than {STALE_DAYS} days ago. Look at the
            program&apos;s own site before you count on anything here.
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
              "It isn't on the official sources we checked. Ask the program.",
            ],
          ]}
        />
      </Section>

      <Section title="What we can't promise">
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
            <strong>We don&apos;t list everything.</strong> If a program
            isn&apos;t here, that doesn&apos;t mean it&apos;s bad.
          </li>
        </ul>
        <p>
          Always confirm the cost and deadline with the program before you apply
          or pay for anything. If you find something wrong here, please{" "}
          <Link href="/report" className={linkClass}>
            report it
          </Link>
          .
        </p>
      </Section>

      <Section title="Who pays us">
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
        <pre className="overflow-x-auto rounded-lg bg-zinc-100 p-4 text-sm dark:bg-zinc-900">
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

function Section({
  title,
  id,
  children,
}: {
  title: string;
  id?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-4 space-y-3">
      <h2 className="text-xl font-semibold">{title}</h2>
      {children}
    </section>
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
          <dt className="font-medium sm:w-48 sm:shrink-0">{term}</dt>
          <dd>{meaning}</dd>
        </div>
      ))}
    </dl>
  );
}
