import type { Offering, Program, Provider, Source } from "@/lib/data/schema";
import {
  CATEGORIES,
  NOT_CONFIRMED,
  currentOffering,
  formatAges,
  formatCost,
  formatDate,
  formatLocation,
  formatStatus,
  formatUsd,
} from "@/lib/format";

const linkClass =
  "text-blue-700 underline underline-offset-4 dark:text-blue-400";

export function ProgramDetails({
  program,
  provider,
}: {
  program: Program;
  provider: Provider | null;
}) {
  const { category, cost, eligibility, howToApply, location } = program;
  const isClosed = program.status === "closed";
  const isUpcoming = currentOffering(program)?.status === "upcoming";

  return (
    <article>
      <h1 className="text-3xl font-semibold tracking-tight">{program.title}</h1>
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
        <p className="mt-1 text-sm">
          Last verified {formatDate(program.lastVerified)}
        </p>
      )}
      {isClosed && (
        <p className="mt-4 rounded-lg bg-zinc-200 p-3 font-medium dark:bg-zinc-800">
          This program isn&apos;t taking applications right now.
        </p>
      )}

      <Section title="Cost">
        <p className="text-2xl font-semibold">
          {formatCost(cost.type)}
        </p>
        <Facts
          rows={[
            [
              "Tuition",
              cost.tuitionUsd === null
                ? NOT_CONFIRMED
                : formatUsd(cost.tuitionUsd),
            ],
            cost.stipendOrWage !== null && ["You earn", cost.stipendOrWage],
            ["Financial aid", list(cost.financialAid, "None offered")],
            cost.costNotes !== null && ["Good to know", cost.costNotes],
          ]}
        />
      </Section>

      <Section title="Who can apply">
        <Facts
          rows={[
            ["Ages", formatAges(eligibility)],
            eligibility.gradeLevels !== null && [
              "Grades",
              list(eligibility.gradeLevels.map(String), "Any grade"),
            ],
            [
              "Diploma or GED",
              yesNo(eligibility.diplomaOrGedRequired, "Required", "Not required"),
            ],
            [
              "Must live in the area",
              yesNo(eligibility.residencyRequired, "Yes", "No"),
            ],
            eligibility.otherRequirements !== null && [
              "Other rules",
              list(eligibility.otherRequirements, "None"),
            ],
          ]}
        />
      </Section>

      <Section title="Dates">
        {program.offerings.length === 0 ? (
          <p>We don&apos;t have confirmed dates. Check with the program.</p>
        ) : (
          <ul className="space-y-4">
            {byStatus(program.offerings).map((offering) => (
              <li key={offering.id}>
                <OfferingDates offering={offering} />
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
            <a
              href={howToApply.url}
              className="block rounded-lg bg-blue-700 px-6 py-3 text-center font-semibold text-white hover:bg-blue-800 sm:inline-block"
            >
              {isUpcoming
                ? "See how to apply on the program's website"
                : "Apply on the program's website"}
            </a>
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
          rows={[
            program.credentialEarned !== null && [
              "Certificate or credential",
              program.credentialEarned,
            ],
            program.outcomes !== null && ["Results", program.outcomes],
          ]}
        />
      </Section>

      <Section title="Sources">
        <p>We got these facts from:</p>
        <ul className="mt-2 space-y-2">
          {uniqueSources(program.sources).map((source) => (
            <li key={source.url}>
              <a href={source.url} className={`${linkClass} break-words`}>
                {source.url.replace(/^https?:\/\//, "")}
              </a>{" "}
              <span className="text-sm">
                (checked {formatDate(source.retrievedAt)})
              </span>
            </li>
          ))}
          {program.sources.filter(isConfirmation).map((source) => (
            <li key={source.confirmedOn + source.quote}>
              {source.answeredBy} told us in writing: &ldquo;{source.quote}&rdquo;{" "}
              <span className="text-sm">
                (answered {formatDate(source.confirmedOn)})
              </span>
            </li>
          ))}
        </ul>
      </Section>
    </article>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-8 border-t border-zinc-200 pt-6 dark:border-zinc-800">
      <h2 className="mb-3 text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Facts({ rows }: { rows: ([string, string] | false)[] }) {
  const shown = rows.filter((row) => row !== false);
  if (shown.length === 0) return null;
  return (
    <dl className="mt-3 space-y-2">
      {shown.map(([label, value]) => (
        <div key={label} className="sm:flex sm:gap-4">
          <dt className="font-medium sm:w-48 sm:shrink-0">{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function OfferingDates({ offering }: { offering: Offering }) {
  const { applicationOpens, applicationDeadline, startDate, endDate } = offering;
  return (
    <>
      <h3 className="font-semibold">
        {offering.term}: {formatStatus(offering.status)}
      </h3>
      <Facts
        rows={[
          applicationOpens !== null && [
            "Applications open",
            formatDate(applicationOpens),
          ],
          [
            "Apply by",
            applicationDeadline !== null
              ? formatDate(applicationDeadline)
              : offering.rollingAdmission
                ? "Any time (no set deadline)"
                : NOT_CONFIRMED,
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
  if (values === null) return NOT_CONFIRMED;
  return values.length > 0 ? values.join(", ") : whenEmpty;
}

function yesNo(value: boolean | null, yes: string, no: string) {
  if (value === null) return NOT_CONFIRMED;
  return value ? yes : no;
}

function byStatus(offerings: Offering[]) {
  const order = { open: 0, upcoming: 1, closed: 2 };
  return offerings.toSorted((a, b) => order[a.status] - order[b.status]);
}

type Confirmation = Extract<Source, { sourceType: "provider_confirmation" }>;
type PublicSource = Exclude<Source, Confirmation>;

function isConfirmation(source: Source): source is Confirmation {
  return source.sourceType === "provider_confirmation";
}

/** One link per page, with the most recent date we checked it. */
function uniqueSources(sources: Source[]) {
  const latest = new Map<string, PublicSource>();
  for (const source of sources) {
    if (isConfirmation(source)) continue;
    const seen = latest.get(source.url);
    if (!seen || seen.retrievedAt < source.retrievedAt) {
      latest.set(source.url, source);
    }
  }
  return [...latest.values()];
}
