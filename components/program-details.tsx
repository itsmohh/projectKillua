import { CalendarPlus } from "lucide-react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { FactGrid, type Fact } from "@/components/ui/fact-grid";
import { PageTitle, Section } from "@/components/ui/section";
import { linkClass } from "@/components/ui/styles";
import type { Offering, Program, Provider } from "@/lib/data/schema";
import {
  FORMAT_LABELS,
  currentOffering,
  formatAges,
  formatDate,
  formatDeadline,
  formatNotPosted,
  formatKind,
  formatPrice,
  formatPriceNote,
  formatStatus,
  nextExactDeadline,
} from "@/lib/format";
import type { ProgramSummary } from "@/lib/search";
import { describeVerified } from "@/lib/verified";
import { ApplyLink } from "./apply-link";
import { ProgramCard } from "./program-card";
import { VerifiedBadge } from "./verified-badge";

export function ProgramDetails({
  program,
  provider,
  similar,
  today,
}: {
  program: Program;
  provider: Provider | null;
  similar: ProgramSummary[];
  today: string;
}) {
  const { cost, howToApply, offerings } = program;
  const kind = formatKind(program);
  const isOpen = program.status !== "closed" && currentOffering(program)?.status === "open";
  const hasPrice = cost.type === "paid" || cost.type === "low_cost";
  const hasCostSection =
    hasPrice ||
    cost.stipendOrWage !== null ||
    cost.costNotes !== null ||
    (cost.financialAid !== null && cost.financialAid.length > 0);
  const priceNote = formatPriceNote(cost);
  const requirements = listRequirements(program.eligibility);
  const deadline = nextExactDeadline(currentOffering(program), today);

  return (
    // On wide screens the price and the apply button sit beside the facts, and
    // stay in view. Everywhere else they come right after the title.
    <article data-wide>
      <div className="lg:grid lg:grid-cols-[1fr_23rem] lg:grid-rows-[auto_1fr] lg:gap-x-16">
        <header>
          {kind && <p className="mb-1 text-muted">{kind}</p>}
          <PageTitle long>{program.title}</PageTitle>
          {provider && (
            <p className="mt-2 text-lg">
              {provider.website ? (
                <a href={provider.website} className={linkClass}>
                  {provider.name}
                </a>
              ) : (
                provider.name
              )}
            </p>
          )}
        </header>

        <Card className="mt-6 lg:sticky lg:top-6 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:self-start lg:p-6">
          <p className="text-3xl font-medium">
            {formatPrice(cost) ?? "Cost not confirmed"}
            {priceNote && "."}
          </p>
          {priceNote && <p className="mt-1 font-semibold">{priceNote}</p>}
          <p className="mt-1">{describeStatus(program)}</p>
          {howToApply.url && (
            <p className="mt-4">
              {program.status === "closed" ? (
                <a href={howToApply.url} className={linkClass}>
                  Visit the program&apos;s website
                </a>
              ) : (
                <ApplyLink href={howToApply.url} slug={program.slug}>
                  {isOpen
                    ? "Apply on the program's website"
                    : "See how to apply"}
                </ApplyLink>
              )}
              {program.status !== "closed" && !isOpen && (
                <span className="mt-2 block text-sm text-muted">Opens the program&apos;s website.</span>
              )}
            </p>
          )}
          {deadline && (
            <p className="mt-2">
              {/* A plain link, because it's a file and not a page. */}
              <a
                href={`/programs/${program.slug}/deadline.ics`}
                download
                className={`${linkClass} inline-flex min-h-11 items-center gap-2`}
              >
                <CalendarPlus aria-hidden="true" className="size-5" />
                Add the deadline to my calendar
              </a>
            </p>
          )}
          {program.lastVerified && (
            <p className="mt-4">
              <VerifiedBadge verified={describeVerified(program.lastVerified, today)} />
            </p>
          )}
        </Card>

        <div className="lg:col-start-1">
          <KeyFacts program={program} />

          <Section title="About">
            <p>{program.description ?? program.summary}</p>
            {program.credentialEarned !== null && (
              <p>
                <strong>Credential:</strong> {program.credentialEarned}
              </p>
            )}
            {program.outcomes !== null && (
              <p>
                <strong>Results:</strong> {program.outcomes}
              </p>
            )}
          </Section>

          {requirements.length > 0 && (
            <Section title="Who can apply">
              <Bullets items={requirements} />
            </Section>
          )}

          {offerings.length > 1 && (
            <Section title="Dates">
              <ul className="space-y-6">
                {byStatus(offerings).map((offering) => (
                  <li key={offering.id}>
                    <h3 className="mb-2 text-lg font-semibold">
                      {offering.term} · {formatStatus(offering.status)}
                    </h3>
                    <FactGrid facts={offeringFacts(offering)} />
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {hasCostSection && (
            <Section title="Cost and aid">
              {cost.stipendOrWage !== null && (
                <p>
                  <strong>Pay:</strong> {cost.stipendOrWage}
                </p>
              )}
              {cost.costNotes !== null && <p>{cost.costNotes}</p>}
              {cost.financialAid !== null && (
                <Bullets
                  items={
                    cost.financialAid.length > 0 ? cost.financialAid : ["No financial aid offered"]
                  }
                />
              )}
              {hasPrice && (
                <p>
                  <Link href="/paying-for-it" className={`${linkClass} inline-block py-1`}>
                    See ways to pay for training or college
                  </Link>
                </p>
              )}
            </Section>
          )}

          {program.status !== "closed" && howToApply.url && (
            <Section title="How to apply">
              {howToApply.steps !== null && howToApply.steps.length > 0 ? (
                <ol className="list-decimal space-y-2 pl-5">
                  {howToApply.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              ) : (
                <p>We couldn&apos;t confirm the steps. Start on the program&apos;s website.</p>
              )}
              <p className="pt-2">
                <ApplyLink href={howToApply.url} slug={program.slug} inline>
                  Go to the program&apos;s website
                </ApplyLink>
              </p>
            </Section>
          )}

          <NotConfirmed program={program} website={howToApply.url ?? provider?.website ?? null} />

          <p className="mt-12">
            Found an error?{" "}
            <Link href={`/report?program=${program.slug}`} className={linkClass}>
              Report a mistake
            </Link>
          </p>
        </div>
      </div>

      {similar.length > 0 && (
        <Section title="Similar programs">
          <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {similar.map((program) => (
              <li key={program.slug}>
                <ProgramCard program={program} heading="h3" />
              </li>
            ))}
          </ul>
        </Section>
      )}
    </article>
  );
}

/** One line under the price: can you apply, and by when? */
function describeStatus(program: Program) {
  const offering = currentOffering(program);
  if (program.status === "closed") return "Not accepting applications";
  if (!offering) return formatStatus("unknown");

  const notPosted = formatNotPosted(offering);
  if (notPosted) return `${notPosted}. Check the program's site.`;

  const { status, applicationOpens, rollingAdmission } = offering;
  const deadline = formatDeadline(offering);
  return [
    status === "upcoming" && applicationOpens
      ? `Applications open ${formatDate(applicationOpens)}`
      : formatStatus(status),
    deadline ? `Apply by ${deadline}` : rollingAdmission && "No set deadline",
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Everything short enough to scan. Unknown facts are left to NotConfirmed. */
function KeyFacts({ program }: { program: Program }) {
  const { eligibility, location, offerings } = program;
  const [offering] = offerings;
  const facts: Fact[] = [
    ["Location", [location.city, location.state].filter(Boolean).join(", ") || null],
    ["Format", location.format && FORMAT_LABELS[location.format]],
    ["Ages", hasAges(eligibility) ? formatAges(eligibility) : null],
    ["Grades", eligibility.gradeLevels && (eligibility.gradeLevels.join(", ") || "Any")],
    // With more than one term, the dates get their own section.
    ...(offerings.length === 1
      ? [["Term", offering.term] satisfies Fact, ...offeringFacts(offering)]
      : []),
  ];
  return (
    <Card className="mt-8">
      <h2 className="sr-only">Key facts</h2>
      <FactGrid facts={facts} />
    </Card>
  );
}

function offeringFacts(offering: Offering): Fact[] {
  const { applicationOpens, startDate, endDate, duration, schedule, status } = offering;
  return [
    ["Applications open", applicationOpens && formatDate(applicationOpens)],
    [status === "closed" ? "Applications closed" : "Apply by", formatDeadline(offering)],
    ["Starts", startDate && formatDate(startDate)],
    ["Ends", endDate && formatDate(endDate)],
    ["Length", duration],
    ["Schedule", schedule],
  ];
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

function listRequirements(eligibility: Program["eligibility"]) {
  const { diplomaOrGedRequired, residencyRequired, otherRequirements } = eligibility;
  const yesNo = (value: boolean | null, yes: string, no: string) =>
    value === null ? [] : [value ? yes : no];
  return [
    ...yesNo(diplomaOrGedRequired, "High school diploma or GED", "No diploma or GED needed"),
    ...yesNo(residencyRequired, "Must live in the area served", "Open to people from any area"),
    ...(otherRequirements ?? []),
  ];
}

/** What we couldn't confirm, as questions to take to the program. */
function NotConfirmed({ program, website }: { program: Program; website: string | null }) {
  const { category, cost, eligibility, location, offerings, status } = program;
  if (status === "closed") return null;
  const charges = cost.type !== "free" && cost.type !== "paid_to_learn";
  const questions = [
    charges && cost.tuitionUsd === null && cost.perCreditUsd === null && "How much does it cost in total?",
    charges && cost.financialAid === null && "Is there financial aid?",
    !hasAges(eligibility) && eligibility.gradeLevels === null && "What ages can apply?",
    // Pre-college programs are for people who are still in high school.
    category !== "pre_college" &&
      eligibility.diplomaOrGedRequired === null &&
      "Do I need a diploma or GED?",
    eligibility.residencyRequired === null && "Do I have to live in a certain place?",
    location.city === null && location.format !== "online" && "Where are the classes?",
    location.format === null && "Is it online or in person?",
    (offerings.length === 0 ||
      offerings.some((o) => formatDeadline(o) === null && !o.rollingAdmission)) &&
      "When is the application deadline?",
    (offerings.length === 0 || offerings.some((o) => o.startDate === null)) && "When does it start?",
  ].filter((question) => question !== false);
  if (questions.length === 0) return null;
  return (
    <Section title="Ask before you apply">
      <div className="rounded-card bg-sunken p-5">
        <p>
          We couldn&apos;t confirm these. Check{" "}
          {website ? (
            <a href={website} className={linkClass}>
              the program&apos;s website
            </a>
          ) : (
            "with the program"
          )}{" "}
          or ask the program.
        </p>
        <ul className="mt-3 list-disc space-y-1 pl-5">
          {questions.map((question) => (
            <li key={question}>{question}</li>
          ))}
        </ul>
      </div>
    </Section>
  );
}

function hasAges({ minAge, maxAge }: Program["eligibility"]) {
  return minAge !== null || maxAge !== null;
}

function byStatus(offerings: Offering[]) {
  const order = { open: 0, upcoming: 1, unknown: 2, closed: 3 };
  return offerings.toSorted((a, b) => order[a.status] - order[b.status]);
}
