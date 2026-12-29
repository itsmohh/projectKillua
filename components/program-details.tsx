import {
  Banknote,
  CalendarDays,
  CalendarPlus,
  Clock,
  MapPin,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { FactGrid, type Fact } from "@/components/ui/fact-grid";
import { PageTitle, Section } from "@/components/ui/section";
import { buttonClass, linkClass } from "@/components/ui/styles";
import type { Offering, Program, Provider } from "@/lib/data/schema";
import {
  FORMAT_LABELS,
  currentOffering,
  formatAges,
  formatDate,
  formatDeadline,
  formatNotPosted,
  formatKind,
  formatPay,
  formatPrice,
  formatPriceNote,
  formatStatus,
  formatNoDeadline,
  formatWho,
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
  workingPapersRule = null,
  today,
  panel = false,
}: {
  program: Program;
  provider: Provider | null;
  similar: ProgramSummary[];
  /** For summer jobs. */
  workingPapersRule?: string | null;
  today: string;
  /** Beside the list on Explore, and not on its own page. */
  panel?: boolean;
}) {
  const { cost, howToApply, job, offerings } = program;
  const kind = formatKind(program);
  const hasPrice = cost.type === "paid" || cost.type === "low_cost";
  const hasCostDetails =
    hasPrice ||
    cost.stipendOrWage !== null ||
    cost.costNotes !== null ||
    (cost.financialAid !== null && cost.financialAid.length > 0);
  const requirements = listRequirements(program.eligibility);
  // Someone who's 18 doesn't need them.
  const papers = job && (program.eligibility.minAge ?? 0) < 18 ? workingPapersRule : null;

  return (
    // On wide screens the price and the apply button sit beside the facts, and
    // stay in view. Everywhere else they come right after the title.
    <article data-wide className={panel ? "[&_section]:mt-8 [&_section_h2]:mb-3 [&_section_h2]:text-xl" : ""}>
      <div className={panel ? "" : "lg:grid lg:grid-cols-[1fr_23rem] lg:grid-rows-[auto_1fr] lg:gap-x-16"}>
        <header>
          {kind && <p className="mb-1 text-muted">{kind}</p>}
          {panel ? (
            <h2 className="text-3xl leading-tight font-semibold">{program.title}</h2>
          ) : (
            <PageTitle long>{program.title}</PageTitle>
          )}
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

        <Actions program={program} today={today} panel={panel} />

        <div className="lg:col-start-1">
          <AtAGlance program={program} />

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

          <Section title="Who can apply">
            {requirements.length > 0 ? (
              <Bullets items={requirements} />
            ) : (
              <p>We couldn&apos;t confirm the age and school rules.</p>
            )}
          </Section>

          {job && (
            <Section title="Pay and hours">
              <p>
                <strong>Pay:</strong> {formatPay(job)}
              </p>
              <p>
                <strong>Hours:</strong> {job.hours ?? "Not confirmed"}
              </p>
              {papers && (
                <p>
                  <strong>Working papers:</strong> {papers}
                  {job.workingPapers && " This program asks to see them."}{" "}
                  <Link href="/working-under-18" className={linkClass}>
                    Rules for working under 18
                  </Link>
                </p>
              )}
              {cost.costNotes !== null && <p>{cost.costNotes}</p>}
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

          {!job && (
            <Section title="Cost and aid">
              {!hasCostDetails && <p>{formatPrice(cost) ?? "Cost not confirmed"}</p>}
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
          <ul className={`grid gap-4 md:grid-cols-2 ${panel ? "" : "lg:grid-cols-3"}`}>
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

/** What to do next: apply, save the date, or open the page. */
function Actions({ program, today, panel }: { program: Program; today: string; panel: boolean }) {
  const { cost, howToApply, job, slug, status } = program;
  const isClosed = status === "closed";
  const isOpen = !isClosed && currentOffering(program)?.status === "open";
  const priceNote = formatPriceNote(cost);
  const deadline = nextExactDeadline(currentOffering(program), today);
  const apply = howToApply.url && !isClosed && (
    <ApplyLink href={howToApply.url} slug={slug} fit={panel}>
      {isOpen ? "Apply on the program's website" : "See how to apply"}
    </ApplyLink>
  );
  const visit = howToApply.url && isClosed && (
    <a href={howToApply.url} className={`${linkClass} inline-flex min-h-11 items-center`}>
      Visit the program&apos;s website
    </a>
  );
  const opensSite = apply && !isOpen && (
    <p className="mt-2 text-sm text-muted">Opens the program&apos;s website.</p>
  );
  const calendar = deadline && (
    // A plain link, because it's a file and not a page.
    <a
      href={`/programs/${slug}/deadline.ics`}
      download
      className={`${linkClass} inline-flex min-h-11 items-center gap-2`}
    >
      <CalendarPlus aria-hidden="true" className="size-5" />
      Add the deadline to my calendar
    </a>
  );
  const verified = program.lastVerified && (
    <VerifiedBadge verified={describeVerified(program.lastVerified, today)} />
  );

  if (panel) {
    return (
      <div className="mt-3 border-b border-line pb-6">
        <p>{describeStatus(program)}</p>
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
          {apply || visit}
          <Link href={`/programs/${slug}`} className={buttonClass("secondary")}>
            Open full page
          </Link>
          {calendar}
        </div>
        {opensSite}
        {verified && <p className="mt-3">{verified}</p>}
      </div>
    );
  }
  return (
    <Card className="mt-6 lg:sticky lg:top-6 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:self-start lg:p-6">
      <p className="text-3xl font-medium">
        {formatPrice(cost, job) ?? "Cost not confirmed"}
        {priceNote && "."}
      </p>
      {priceNote && <p className="mt-1 font-semibold">{priceNote}</p>}
      <p className="mt-1">{describeStatus(program)}</p>
      {(apply || visit) && <div className="mt-4">{apply || visit}</div>}
      {opensSite}
      {calendar && <p className="mt-2">{calendar}</p>}
      {verified && <p className="mt-4">{verified}</p>}
    </Card>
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
    deadline ? `Apply by ${deadline}` : rollingAdmission ? "No set deadline" : status === "open" && formatNoDeadline(program),
  ]
    .filter(Boolean)
    .join(" · ");
}

/**
 * The facts people compare: the same lines on every program, so they're easy to
 * compare. A line says so when we don't know.
 */
function AtAGlance({ program }: { program: Program }) {
  const { cost, eligibility, job, location, offerings } = program;
  // With more than one term, the dates get their own section.
  const offering = offerings.length === 1 ? offerings[0] : null;
  const deadline = offering && formatDeadline(offering);
  const join = (...parts: (string | null | false | undefined)[]) =>
    parts.filter(Boolean).join(" · ") || null;

  const rows: [icon: LucideIcon, label: string, main: string | null, more: string | null, unknown: string | null][] = [
    [Banknote, job ? "Pay" : "Cost", formatPrice(cost, job), formatPriceNote(cost), "Cost not confirmed"],
    [
      UserRound,
      "Who can apply",
      formatWho(eligibility),
      // formatWho has room for grades or ages, not both.
      eligibility.gradeLevels?.length && hasAges(eligibility)
        ? `Ages ${formatAges(eligibility)}`
        : null,
      "Age and school rules not confirmed",
    ],
    [
      MapPin,
      "Where",
      join([location.city, location.state].filter(Boolean).join(", "), location.format && FORMAT_LABELS[location.format]),
      location.county && `${location.county} County`,
      "Location not confirmed",
    ],
    [
      CalendarDays,
      "Dates",
      join(
        offering?.applicationOpens &&
          `Applications ${offering.status === "upcoming" ? "open" : "opened"} ${formatDate(offering.applicationOpens)}`,
        deadline && `${offering.status === "closed" ? "Applications closed" : "Apply by"} ${deadline}`,
      ) ?? (offerings.length > 1 ? "More than one term. See the dates below." : (offering?.term ?? null)),
      offering &&
        join(
          deadline || offering.applicationOpens ? offering.term : null,
          offering.startDate && `Starts ${formatDate(offering.startDate)}`,
          offering.endDate && `Ends ${formatDate(offering.endDate)}`,
        ),
      "Dates not confirmed",
    ],
    [
      Clock,
      "Time",
      job?.hours ?? (offering && (offering.duration ?? offering.schedule)),
      job?.hours ? offering && join(offering.duration, offering.schedule) : offering?.duration ? offering.schedule : null,
      // Left out when missing, because the description sometimes covers it.
      null,
    ],
  ];
  return (
    <Section title="At a glance">
      <dl className="space-y-4">
        {rows
          .filter(([, , main, , unknown]) => main !== null || unknown !== null)
          .map(([Icon, label, main, more, unknown]) => (
            <div key={label} className="flex gap-4">
              <dt className="pt-0.5">
                <Icon aria-hidden="true" className="size-5 text-muted" />
                <span className="sr-only">{label}</span>
              </dt>
              <dd>
                <span className={`block ${main ? "font-medium" : "text-muted"}`}>{main ?? unknown}</span>
                {more && <span className="mt-0.5 block text-sm text-muted">{more}</span>}
              </dd>
            </div>
          ))}
      </dl>
    </Section>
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
  const { whoApplies, gradeLevels, diplomaOrGedRequired, residencyRequired, otherRequirements } = eligibility;
  const yesNo = (value: boolean | null, yes: string, no: string) =>
    value === null ? [] : [value ? yes : no];
  return [
    // Ages or grades alone. The diploma has its own line.
    ...(whoApplies !== null || gradeLevels?.length || hasAges(eligibility)
      ? [formatWho({ ...eligibility, diplomaOrGedRequired: null }) ?? ""]
      : []),
    ...(whoApplies === null && gradeLevels?.length && hasAges(eligibility)
      ? [`Ages ${formatAges(eligibility)}`]
      : []),
    ...yesNo(diplomaOrGedRequired, "High school diploma or GED", "No diploma or GED needed"),
    // Who applies already names the place.
    ...yesNo(whoApplies !== null ? null : residencyRequired, "Must live in the area served", "Open to people from any area"),
    ...(otherRequirements ?? []),
  ];
}

/** What we couldn't confirm, as questions to take to the program. */
function NotConfirmed({ program, website }: { program: Program; website: string | null }) {
  const { category, cost, eligibility, job, location, offerings, status } = program;
  if (status === "closed") return null;
  const charges = cost.type !== "free" && cost.type !== "paid_to_learn";
  const questions = [
    charges && cost.tuitionUsd === null && cost.perCreditUsd === null && "How much does it cost in total?",
    charges && cost.financialAid === null && "Is there financial aid?",
    job && job.payUsd === null && "How much does it pay?",
    job && job.hours === null && "How many hours would I work?",
    !hasAges(eligibility) &&
      eligibility.gradeLevels === null &&
      eligibility.whoApplies === null &&
      "What ages can apply?",
    // These are for people who are still in school.
    category !== "pre_college" &&
      category !== "vocational_high_school" &&
      eligibility.diplomaOrGedRequired === null &&
      "Do I need a diploma or GED?",
    eligibility.residencyRequired === null && "Do I have to live in a certain place?",
    location.city === null && location.format !== "online" && (job ? "Where would I work?" : "Where are the classes?"),
    location.format === null && "Is it online or in person?",
    (offerings.length === 0 ||
      offerings.some((o) => formatDeadline(o) === null && !o.rollingAdmission)) &&
      "When is the application deadline?",
    (offerings.length === 0 || offerings.some((o) => o.startDate === null)) && "When does it start?",
  ].filter((question) => typeof question === "string");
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
