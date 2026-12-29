import Link from "next/link";
import type { GuideFact } from "@/lib/data/reference";
import { NO_FILTERS, exploreUrl } from "@/lib/search";
import { describeVerified } from "@/lib/verified";
import { VerifiedBadge } from "./verified-badge";
import { Card } from "@/components/ui/card";
import { PageTitle, Section } from "@/components/ui/section";
import { buttonClass, linkClass } from "@/components/ui/styles";

const STATE = "https://www.nj.gov/labor";

/**
 * New Jersey's rules for working under 18. Every rule comes from
 * data/reference/working-under-18.json, which only uses the state Department of
 * Labor and gets re-checked. Only headings and links are written here.
 */
export function WorkingGuide({
  facts,
  hasJobs,
  today,
}: {
  facts: GuideFact[];
  /** Whether we list any summer jobs to link to. */
  hasJobs: boolean;
  today: string;
}) {
  const list = (id: string) => {
    const fact = facts.find((item) => item.id === id);
    if (!fact) throw new Error(`working-under-18.json has no "${id}"`);
    return [fact.text].flat();
  };
  const text = (id: string) => list(id).join(" ");
  // The page is only as fresh as the fact checked longest ago.
  const [oldestCheck] = facts.map(({ lastVerified }) => lastVerified).toSorted();

  return (
    <article data-wide>
      <PageTitle>Working under 18 in New Jersey</PageTitle>
      <p className="mt-3 max-w-3xl text-lg">
        What you need before you start, when you can work, and what your employer owes you. These
        are the state&apos;s rules, in plain English. This isn&apos;t legal advice.
      </p>

      <Section title="Get your working papers">
        <div className="max-w-3xl space-y-3">
          <p>{text("working-papers")}</p>
          <p>{text("papers-how")}</p>
          <p>
            {text("papers-each-job")} {text("papers-free")}
          </p>
          <p>{text("papers-help")}</p>
          <p className="pt-2">
            <a href={`${STATE}/youngworkers/find-a-job/working-papers/index.shtml`} className={buttonClass()}>
              Apply on the state&apos;s website
            </a>
          </p>
        </div>
      </Section>

      <Section title="When you can work">
        <ul className="grid gap-4 md:grid-cols-2">
          <Hours ages="Ages 14 and 15" school={list("hours-15-school")} summer={list("hours-15-summer")} />
          <Hours ages="Ages 16 and 17" school={list("hours-17-school")} summer={list("hours-17-summer")} />
        </ul>
        <p className="max-w-3xl">
          {text("hours-days")} {text("hours-exceptions")}
        </p>
      </Section>

      <div className="grid gap-x-16 lg:grid-cols-2">
        <Section title="Pay">
          <p>{text("minimum-wage")}</p>
          <p>{text("pay-exception")}</p>
          <p>These jobs do have to pay you at least the minimum wage:</p>
          <Bullets items={list("pay-jobs")} />
          <p>{text("pay-rights")}</p>
        </Section>

        <Section title="Breaks and sick time">
          <p>{text("breaks")}</p>
          <p>{text("sick-leave")}</p>
        </Section>

        <Section title="Jobs you can do">
          <h3 className="font-semibold">From age 14</h3>
          <Bullets items={list("jobs-14")} />
          <h3 className="pt-2 font-semibold">From age 16</h3>
          <Bullets items={list("jobs-16")} />
        </Section>

        <Section title="Jobs you can't do">
          <h3 className="font-semibold">Under 16, you can&apos;t</h3>
          <Bullets items={list("jobs-not-15")} />
          <h3 className="pt-2 font-semibold">Not allowed until 18</h3>
          <Bullets items={list("jobs-not-17")} />
        </Section>
      </div>
      <p className="mt-6 max-w-3xl">{text("jobs-more")}</p>

      <Section title="If something's wrong at work">
        <div className="max-w-3xl space-y-3">
          <p>{text("report-how")}</p>
          <p>
            {text("report-safe")} {text("report-status")}
          </p>
          <p>{text("report-anonymous")}</p>
          <p className="pt-2">
            <a
              href={`${STATE}/wageandhour/claims-appeals-investigations/file/index.shtml`}
              className={buttonClass("secondary")}
            >
              File a complaint with the state
            </a>
          </p>
        </div>
      </Section>

      {hasJobs && (
        <Section title="Find a job">
          <p>
            <Link href={exploreUrl({ ...NO_FILTERS, path: "summer_job" })} className={`${linkClass} inline-block py-1`}>
              See summer jobs and paid internships
            </Link>
          </p>
        </Section>
      )}

      <p className="mt-12">
        <VerifiedBadge verified={describeVerified(oldestCheck, today)} />
      </p>
      <p className="mt-3">
        Found an error?{" "}
        <Link href="/report" className={linkClass}>
          Report a mistake
        </Link>
      </p>
    </article>
  );
}

function Hours({ ages, school, summer }: { ages: string; school: string[]; summer: string[] }) {
  return (
    <Card as="li" className="sm:p-6">
      <h3 className="text-xl font-medium">{ages}</h3>
      <h4 className="mt-4 mb-1 text-sm text-muted">During the school year</h4>
      <Bullets items={school} />
      <h4 className="mt-4 mb-1 text-sm text-muted">Last day of school to Labor Day</h4>
      <Bullets items={summer} />
    </Card>
  );
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-1 pl-5">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}
