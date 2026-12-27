import Link from "next/link";
import type { GuideFact } from "@/lib/data/reference";
import { formatUsd } from "@/lib/format";
import {
  NO_FILTERS,
  exploreUrl,
  sortPrograms,
  type Filters,
  type ProgramSummary,
} from "@/lib/search";
import { describeVerified } from "@/lib/verified";
import { ProgramCard } from "./program-card";
import { VerifiedBadge } from "./verified-badge";
import { Card } from "@/components/ui/card";
import { PageTitle, Section } from "@/components/ui/section";
import { linkClass } from "@/components/ui/styles";

const see = (filters: Partial<Filters>) => exploreUrl({ ...NO_FILTERS, ...filters });

/**
 * What an apprenticeship is and how to get one. Anything that states a fact comes
 * from data/reference/apprenticeships.json, so it gets re-checked. Only advice,
 * links and counts from our own listings are written here.
 */
export function ApprenticeshipGuide({
  facts,
  programs,
  today,
}: {
  facts: GuideFact[];
  programs: ProgramSummary[];
  today: string;
}) {
  const list = (id: string) => {
    const fact = facts.find((item) => item.id === id);
    if (!fact) throw new Error(`apprenticeships.json has no "${id}"`);
    return [fact.text].flat();
  };
  const text = (id: string) => list(id).join(" ");
  const listed = sortPrograms(
    programs.filter(({ category }) => category === "apprenticeship"),
    "deadline",
    today,
  );
  const hasPre = programs.some(({ category }) => category === "pre_apprenticeship");
  // The page is only as fresh as the fact checked longest ago.
  const [oldestCheck] = facts.map(({ lastVerified }) => lastVerified).toSorted();

  return (
    <article data-wide>
      <PageTitle>Apprenticeships explained</PageTitle>
      <p className="mt-3 max-w-3xl text-lg">{text("what")}</p>
      <div className="mt-3 max-w-3xl space-y-3">
        <p>{text("registered")}</p>
        <p>{text("fields")}</p>
      </div>

      <Section title="How it compares">
        <p className="max-w-3xl">
          All three can lead to a good career. The right one depends on the job you
          want, what you can pay and how you like to learn.
        </p>
        <ul className="grid gap-4 md:grid-cols-3">
          <Path
            name="Apprenticeship"
            rows={[
              ["Cost", text("cost")],
              ["Pay while you learn", text("pay")],
              ["Time", text("length")],
              ["What you finish with", text("result")],
            ]}
            href={see({ path: "apprenticeship" })}
            link="See apprenticeships"
          />
          <Path
            name="Career training"
            rows={[
              ["Cost", describeTrainingCost(programs)],
              ["Pay while you learn", "Most programs don't pay you. The listing says so if one does."],
              ["Time", text("training-length")],
              ["What you finish with", "Usually a certificate or diploma from the school. Check the listing."],
            ]}
            href="/career-training"
            link="Compare career fields"
          />
          <Path
            name="College"
            rows={[
              ["Cost", text("college-cost")],
              ["Pay while you learn", "Classes don't pay you."],
              ["Time", text("college-length")],
              ["What you finish with", text("college")],
            ]}
            href="/paying-for-it"
            link="See ways to pay"
          />
        </ul>
      </Section>

      <div className="grid gap-x-16 lg:grid-cols-2">
        <Section title="What you usually need">
          <p>Each program sets its own rules. Union programs we list often ask for:</p>
          <ul className="list-disc space-y-1 pl-5">
            {list("needs").map((need) => (
              <li key={need}>{need}</li>
            ))}
          </ul>
        </Section>

        <Section title="If you're under 18">
          <p>{text("pre")}</p>
          <p>{text("pre-school")}</p>
          {hasPre && (
            <p>
              <Link href={see({ path: "pre_apprenticeship" })} className={`${linkClass} inline-block py-1`}>
                See pre-apprenticeships
              </Link>
            </p>
          )}
        </Section>

        <Section title="How to apply">
          <p>{text("apply")}</p>
          <p>{text("dates")}</p>
          <p>{text("help")}</p>
          <p className="flex flex-wrap gap-x-6">
            <a href="https://www.apprenticeship.gov/apprenticeship-job-finder" className={`${linkClass} inline-block py-1`}>
              Search all openings on Apprenticeship.gov
            </a>
            <a href="https://www.nj.gov/labor/career-services/contact-us/one-stops" className={`${linkClass} inline-block py-1`}>
              Find a One-Stop Career Center
            </a>
          </p>
        </Section>

        <Section title="What to do now">
          <dl className="space-y-4">
            <Step ages="Ages 14–15">
              {text("algebra")} Try a trade or a summer program to see what you like.{" "}
              <Link href={see({ age: "14" })} className={linkClass}>
                See programs for age 14
              </Link>
            </Step>
            <Step ages="Ages 16–17">
              Ask your school counselor about pre-apprenticeships and vocational classes.
              Look up what the program you want asks for.{" "}
              <Link href={see({ age: "16" })} className={linkClass}>
                See programs for age 16
              </Link>
            </Step>
            <Step ages="Age 18 and older">
              Get your diploma or GED and your other papers together. Check program
              websites often, and apply to more than one.{" "}
              <Link href={see({ path: "apprenticeship", age: "18" })} className={linkClass}>
                See apprenticeships for age 18
              </Link>
            </Step>
          </dl>
        </Section>
      </div>

      {listed.length > 0 && (
        <Section title="Apprenticeships in New Jersey">
          <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {listed.map((program) => (
              <li key={program.slug}>
                <ProgramCard program={program} heading="h3" />
              </li>
            ))}
          </ul>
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

function Path({
  name,
  rows,
  href,
  link,
}: {
  name: string;
  rows: [label: string, text: string][];
  href: string;
  link: string;
}) {
  return (
    <Card as="li" className="flex flex-col sm:p-6">
      <h3 className="text-xl font-medium">{name}</h3>
      <dl className="mt-4 mb-6 space-y-4">
        {rows.map(([label, words]) => (
          <div key={label}>
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="mt-0.5">{words}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-auto">
        <Link href={href} className={`${linkClass} inline-block py-1`}>
          {link}
        </Link>
      </p>
    </Card>
  );
}

function Step({ ages, children }: { ages: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="font-semibold">{ages}</dt>
      <dd className="mt-1">{children}</dd>
    </div>
  );
}

/** From our own listings, so it's always the prices the site shows. */
function describeTrainingCost(programs: ProgramSummary[]) {
  const training = programs.filter(({ category }) => category === "trade_school");
  const prices = training.flatMap(({ priceUsd }) => (priceUsd === null ? [] : [priceUsd]));
  const paid = prices.filter((price) => price > 0);
  if (paid.length === 0) return "Check each listing for the price.";
  const free = training.some(({ cost }) => cost === "free");
  return `Most programs charge tuition. The ones we list with a price go from ${formatUsd(Math.min(...paid))} to ${formatUsd(Math.max(...paid))}.${free ? " Some are free." : ""}`;
}
