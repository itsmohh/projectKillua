import Link from "next/link";
import type { Offering, Program, Provider } from "@/lib/data/schema";
import {
  CATEGORIES,
  NOT_CONFIRMED,
  currentOffering,
  formatAges,
  formatCost,
  formatDate,
  formatDeadline,
  formatLocation,
  formatStatus,
  formatTuition,
} from "@/lib/format";
import { describeVerified } from "@/lib/verified";
import { ApplyLink } from "./apply-link";
import { VerifiedBadge } from "./verified-badge";
import { PageTitle, Section } from "@/components/ui/section";
import { linkClass } from "@/components/ui/styles";

export function ProgramDetails({
  program,
  provider,
  today,
}: {
  program: Program;
  provider: Provider | null;
  today: string;
}) {
  const { category, cost, eligibility, howToApply, location } = program;
  /** Where to look for anything we couldn't confirm. */
  const website = howToApply.url ?? provider?.website ?? null;
  const isClosed = program.status === "closed";
  const isOpen = currentOffering(program)?.status === "open";

  return (
    <article>
      <PageTitle>{program.title}</PageTitle>
      {provider && (
        <p className="mt-1 text-lg">
          {provider.website ? (
            <a href={provider.website} className={linkClass}>
              {provider.name}
            </a>
          ) : (
            provider.name
          )}
        </p>
      )}
      <p className="mt-1">{formatLocation(location)}</p>
      {program.lastVerified && (
        <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
          <VerifiedBadge verified={describeVerified(program.lastVerified, today)} />
          <Link href="/how-we-verify#badge" className={`${linkClass} py-1 text-sm`}>
            What this means
          </Link>
        </p>
      )}
      {isClosed && (
        <p className="mt-4 rounded-control bg-sunken p-4 font-medium">
          This program is not accepting applications.
        </p>
      )}

      <Section title="Cost">
        <p className="font-display text-3xl font-extrabold">
          {formatCost(cost)}
        </p>
        <Facts
          website={website}
          rows={[
            // The cost note already covers a missing price.
            (formatTuition(cost) !== null || cost.costNotes === null) && ["Tuition", formatTuition(cost)],
            cost.stipendOrWage !== null && ["Pay", cost.stipendOrWage],
            ["Financial aid", list(cost.financialAid, "None offered")],
            cost.costNotes !== null && ["Details", cost.costNotes],
          ]}
        />
        {(cost.type === "paid" || cost.type === "low_cost") && (
          <p className="mt-3">
            <Link href="/paying-for-it" className={`${linkClass} inline-block py-1`}>
              See ways to pay for training or college
            </Link>
          </p>
        )}
      </Section>

      <Section title="Eligibility">
        <Facts
          website={website}
          rows={[
            ["Ages", knownAges(eligibility)],
            eligibility.gradeLevels !== null && [
              "Grades",
              list(eligibility.gradeLevels.map(String), "Any grade"),
            ],
            [
              "Diploma or GED",
              yesNo(eligibility.diplomaOrGedRequired, "Required", "Not required"),
            ],
            [
              "Local residency",
              yesNo(eligibility.residencyRequired, "Required", "Not required"),
            ],
            eligibility.otherRequirements !== null && [
              "Other requirements",
              list(eligibility.otherRequirements, "None"),
            ],
          ]}
        />
      </Section>

      <Section title="Dates">
        {program.offerings.length === 0 ? (
          <NotConfirmed what={["application and start dates"]} website={website} />
        ) : (
          <ul className="space-y-4">
            {byStatus(program.offerings).map((offering) => (
              <li key={offering.id}>
                <OfferingDates offering={offering} website={website} />
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="How to apply">
        {howToApply.steps !== null && howToApply.steps.length > 0 && (
          <ol className="mb-4 list-decimal space-y-1 pl-5">
            {howToApply.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        )}
        {howToApply.url &&
          (isClosed ? (
            <a href={howToApply.url} className={linkClass}>
              Visit the program&apos;s website
            </a>
          ) : (
            <ApplyLink href={howToApply.url} slug={program.slug}>
              {isOpen
                ? "Apply on the program's website"
                : "See how to apply on the program's website"}
            </ApplyLink>
          ))}
      </Section>

      <Section title="About this program">
        {category && (
          <p>
            <strong>{CATEGORIES[category].label}:</strong>{" "}
            {CATEGORIES[category].meaning}
          </p>
        )}
        <p className="mt-3">{program.description ?? program.summary}</p>
        <Facts
          website={website}
          rows={[
            program.credentialEarned !== null && [
              "Certificate or credential",
              program.credentialEarned,
            ],
            program.outcomes !== null && ["Results", program.outcomes],
          ]}
        />
      </Section>

      <p className="mt-12">
        Found an error?{" "}
        <Link href={`/report?program=${program.slug}`} className={linkClass}>
          Report a mistake
        </Link>
      </p>
    </article>
  );
}

/** A null value means we don't know. Those facts are listed together below the rest. */
function Facts({
  rows,
  website,
}: {
  rows: ([string, string | null] | false)[];
  website: string | null;
}) {
  const shown = rows.filter((row) => row !== false);
  const unknown = shown.filter(([, value]) => value === null).map(([label]) => label);
  const known = shown.filter(([, value]) => value !== null);
  return (
    <>
      {known.length > 0 && (
        <dl className="mt-3 space-y-2">
          {known.map(([label, value]) => (
            <div key={label} className="sm:flex sm:gap-4">
              <dt className="font-bold sm:w-48 sm:shrink-0">{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {unknown.length > 0 && <NotConfirmed what={unknown} website={website} />}
    </>
  );
}

function NotConfirmed({ what, website }: { what: string[]; website: string | null }) {
  const names = what.map((name) => (name.startsWith("Diploma") ? name : name.toLowerCase()));
  return (
    <p className="mt-3 text-muted">
      {NOT_CONFIRMED}: {names.join(", ")}. Check{" "}
      {website ? (
        <a href={website} className={linkClass}>
          the program&apos;s website
        </a>
      ) : (
        "with the program"
      )}
      .
    </p>
  );
}

function OfferingDates({ offering, website }: { offering: Offering; website: string | null }) {
  const { applicationOpens, startDate, endDate } = offering;
  return (
    <>
      <h3 className="font-semibold">
        {offering.term}: {formatStatus(offering.status)}
      </h3>
      <Facts
        website={website}
        rows={[
          applicationOpens !== null && [
            "Applications open",
            formatDate(applicationOpens),
          ],
          [
            "Apply by",
            formatDeadline(offering) ??
              (offering.rollingAdmission ? "No set deadline" : null),
          ],
          startDate !== null && ["Starts", formatDate(startDate)],
          endDate !== null && ["Ends", formatDate(endDate)],
          offering.duration !== null && ["Length", offering.duration],
          offering.schedule !== null && ["Schedule", offering.schedule],
        ]}
      />
    </>
  );
}

/** Null means we don't know. An empty list means a source says there are none. */
function list(values: string[] | null, whenEmpty: string) {
  if (values === null) return null;
  return values.length > 0 ? values.join(values.some((value) => value.includes(",")) ? "; " : ", ") : whenEmpty;
}

function yesNo(value: boolean | null, yes: string, no: string) {
  if (value === null) return null;
  return value ? yes : no;
}

function knownAges(eligibility: Program["eligibility"]) {
  return eligibility.minAge === null && eligibility.maxAge === null ? null : formatAges(eligibility);
}

function byStatus(offerings: Offering[]) {
  const order = { open: 0, upcoming: 1, unknown: 2, closed: 3 };
  return offerings.toSorted((a, b) => order[a.status] - order[b.status]);
}
