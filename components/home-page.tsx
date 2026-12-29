import { ArrowRight, BadgeCheck, CircleHelp, Search, ShieldCheck, type LucideIcon } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { Card, cardLinkClass } from "@/components/ui/card";
import { Section } from "@/components/ui/section";
import { buttonClass, linkClass } from "@/components/ui/styles";
import { ProgramCard } from "@/components/program-card";
import type { EntryNeeds } from "@/lib/data/reference";
import { describeEntry } from "@/lib/entry-education";
import { FIELD_GROUPS } from "@/lib/fields";
import { CLOSED_NOW, formatThousands } from "@/lib/format";
import {
  AGES,
  ALL_TRADES,
  NO_FILTERS,
  exploreUrl,
  isTraining,
  nextDeadline,
  sortPrograms,
  type Filters,
  type ProgramSummary,
} from "@/lib/search";

const SHOWN_PAID = 3;
const SHOWN_DEADLINES = 3;
const SHOWN_FIELDS = 4;
/** The groups of career fields students ask for most. */
const TOP_GROUPS = ["healthcare", "tech"] as const;

/** A trade's pay, for the featured panel. */
export type TradePay = { href: string; job: string; annualMedian: number; year: number; entry: EntryNeeds };

export function HomePage({
  programs,
  pay,
  today,
}: {
  programs: ProgramSummary[];
  pay: TradePay | null;
  today: string;
}) {
  const paid = paidPicks(programs, today);
  return (
    // data-wide gives this page more room. See app/(listings)/layout.tsx.
    <div data-wide>
      <Hero />
      <GetPaid programs={programs} picks={paid} />
      <TopFields programs={programs} />
      <Section title="Browse by path">
        <Paths programs={programs} />
      </Section>
      {/* Not the ones already shown under "Get paid". */}
      <Deadlines programs={programs.filter((program) => !paid.includes(program))} today={today} />
      {pay && <Pay pay={pay} />}
      <Trust />
    </div>
  );
}

/** A bright band as wide as the window. Its colors are in app/globals.css. */
function Hero() {
  return (
    <div
      data-hero
      className="relative left-1/2 -mt-10 w-screen -translate-x-1/2 px-4 pt-12 pb-12 sm:-mt-14 sm:pt-20 sm:pb-20"
    >
      <div className="mx-auto max-w-4xl sm:text-center">
        <h1 className="headline text-[2.5rem] leading-[1.02] sm:text-6xl lg:text-7xl">
          Find your next step after high school
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg leading-snug sm:text-xl">
          Paid jobs and apprenticeships, career training and college programs for New Jersey
          teens and young adults. Compare costs, see if you can join, and learn how to apply.
        </p>

        <Form action="/explore" role="search" className="mx-auto mt-7 max-w-3xl sm:mt-8">
          <div className="flex items-center gap-2 rounded-card border border-edge bg-surface p-2 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-primary">
            <Search aria-hidden="true" className="ml-2 size-5 shrink-0" />
            <input
              name="q"
              type="search"
              aria-label="Search programs"
              placeholder="Try nursing"
              className="min-h-12 min-w-0 flex-1 bg-transparent text-lg outline-none placeholder:text-muted"
            />
            <button
              type="submit"
              className="min-h-12 rounded-control bg-primary px-5 font-medium text-on-primary transition-colors hover:bg-primary-hover sm:px-6"
            >
              Search
            </button>
          </div>
        </Form>
        <Ages />
      </div>
    </div>
  );
}

const see = (filters: Partial<Filters>) => exploreUrl({ ...NO_FILTERS, ...filters });

/** The quickest way in: one tap to what's open to your age. The age is only in the address. */
function Ages() {
  return (
    <nav aria-labelledby="your-age" className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 sm:justify-center">
      <p id="your-age" className="text-lg font-medium max-sm:w-full">
        See what&apos;s open to your age. I&apos;m
      </p>
      <ul className="grid grid-cols-4 gap-2 max-sm:w-full sm:flex">
        {AGES.map((age) => (
          <li key={age}>
            <Link
              href={see({ age: `${age}` })}
              className="flex min-h-11 min-w-12 items-center justify-center rounded-control border border-edge bg-surface font-medium transition-colors hover:border-primary hover:text-primary"
            >
              {age}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Paths with something in them. We don't show how many (see CLAUDE.md). */
function Paths({ programs }: { programs: ProgramSummary[] }) {
  const has = (matches: (program: ProgramSummary) => boolean) => programs.some(matches);
  const paths: [title: string, href: string, shown: boolean][] = [
    ["Career training", see({ path: ALL_TRADES }), has(isTraining)],
    ["Apprenticeships", see({ path: "apprenticeship" }), has(({ category }) => category === "apprenticeship")],
    ["Pre-college", see({ path: "pre_college" }), has(({ category }) => category === "pre_college")],
    ["Free to attend", see({ cost: "free" }), has(({ cost }) => cost === "free")],
  ];
  return (
    <>
      <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {paths
          .filter(([, , shown]) => shown)
          .map(([title, href]) => (
            <Card as="li" tappable key={title} className="flex flex-col justify-between gap-4 sm:gap-8 sm:p-6">
              <h3 className="leading-snug font-medium sm:text-xl">
                <Link href={href} className={cardLinkClass}>
                  {title}
                </Link>
              </h3>
              <ArrowRight aria-hidden="true" className="size-5 text-primary" />
            </Card>
          ))}
      </ul>
      <p className="flex flex-wrap gap-x-6">
        <Link href="/career-training" className={`${linkClass} inline-block py-2`}>
          Compare careers and pay
        </Link>
        <Link href="/apprenticeships" className={`${linkClass} inline-block py-2`}>
          How apprenticeships work
        </Link>
        <Link href="/paying-for-it" className={`${linkClass} inline-block py-2`}>
          Ways to pay
        </Link>
        <Link href="/working-under-18" className={`${linkClass} inline-block py-2`}>
          Working under 18
        </Link>
      </p>
    </>
  );
}

function Pay({ pay }: { pay: TradePay }) {
  return (
    <Section title="Know the pay before you start">
      <div className="grid gap-6 rounded-card border border-line bg-sunken p-6 md:grid-cols-[auto_1fr] md:items-center md:gap-16 md:p-12">
        <div>
          <p className="font-medium">{pay.job}</p>
          <p className="headline text-5xl leading-tight sm:text-7xl">
            {formatThousands(pay.annualMedian)}
          </p>
          <p className="text-muted">median pay in New Jersey</p>
        </div>
        <div className="space-y-2">
          <p>{describeEntry(pay.entry).text}</p>
          <p className="text-sm text-muted">
            Half earn more and half earn less. It isn&apos;t starting pay. From the
            U.S. Bureau of Labor Statistics, May {pay.year}.
          </p>
          <p className="flex flex-wrap gap-x-6">
            <Link href={pay.href} className={`${linkClass} inline-block py-2`}>
              Learn more about this field
            </Link>
            <Link href="/career-training" className={`${linkClass} inline-block py-2`}>
              Compare all fields
            </Link>
          </p>
        </div>
      </div>
    </Section>
  );
}

function Deadlines({ programs, today }: { programs: ProgramSummary[]; today: string }) {
  const deadlines = nextDeadlines(programs, today);
  if (deadlines.length === 0) return null;
  return (
    <Section title="Next deadlines">
      <Cards programs={deadlines.map(({ program }) => program)} />
      <p className="pt-3">
        <Link href={see({ deadline: "open" })} className={buttonClass("secondary")}>
          See everything open now
        </Link>
      </p>
    </Section>
  );
}

/** Programs that pay, a few to start with and ways to see the rest. */
function GetPaid({ programs, picks }: { programs: ProgramSummary[]; picks: ProgramSummary[] }) {
  if (!programs.some(isPaid)) return null;
  const links = [
    ["summer_job", "Summer jobs and paid internships"],
    ["apprenticeship", "Apprenticeships"],
  ].filter(([path]) => programs.some(({ category }) => category === path));
  return (
    <Section title="Get paid">
      <Cards programs={picks} />
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3">
        <Link href={see({ cost: "paid_to_learn" })} className={buttonClass()}>
          See everything that pays
        </Link>
        {links.map(([path, label]) => (
          <Link key={path} href={see({ path })} className={`${linkClass} inline-block py-2`}>
            {label}
          </Link>
        ))}
      </div>
    </Section>
  );
}

/** Healthcare and tech, side by side, with the fields that have the most programs. */
function TopFields({ programs }: { programs: ProgramSummary[] }) {
  const groups = TOP_GROUPS.map((group) => ({ group, fields: topFields(programs, group) })).filter(
    ({ fields }) => fields.length > 0,
  );
  if (groups.length === 0) return null;
  return (
    <Section title="Healthcare and tech">
      <div className="grid gap-4 md:grid-cols-2">
        {groups.map(({ group, fields }) => (
          <Card key={group} className="sm:p-6">
            <h3 className="text-xl font-medium">{FIELD_GROUPS[group]}</h3>
            <ul className="mt-3 divide-y divide-line border-y border-line">
              {fields.map(({ key, name }) => (
                <li key={key}>
                  <Link
                    href={`/career-training/${key}`}
                    className="flex min-h-12 items-center justify-between gap-3 py-2 hover:text-primary"
                  >
                    {name}
                    <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-primary" />
                  </Link>
                </li>
              ))}
            </ul>
            <Link href={see({ trade: group })} className={`${linkClass} mt-3 inline-block py-2`}>
              See all {FIELD_GROUPS[group].toLowerCase()} programs
            </Link>
          </Card>
        ))}
      </div>
    </Section>
  );
}

function Cards({ programs }: { programs: ProgramSummary[] }) {
  return (
    <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {programs.map((program) => (
        <li key={program.slug}>
          <ProgramCard program={program} heading="h3" />
        </li>
      ))}
    </ul>
  );
}

const isPaid = ({ cost }: ProgramSummary) => cost === "paid_to_learn";

/** Programs that pay and aren't closed: summer jobs, then the soonest deadlines. One from each place. */
export function paidPicks(programs: ProgramSummary[], today: string) {
  const open = sortPrograms(
    programs.filter((program) => isPaid(program) && program.applications !== CLOSED_NOW),
    "deadline",
    today,
  );
  // A job with nothing posted yet isn't a good first thing to see.
  const isPosted = ({ applications, keyFact }: ProgramSummary) => Boolean(applications || keyFact);
  const jobs = open.filter((program) => program.category === "summer_job" && isPosted(program));
  return [...new Set([...jobs, ...open])]
    .filter((program, i, all) => all.findIndex(({ provider }) => provider === program.provider) === i)
    .slice(0, SHOWN_PAID);
}

/** The fields in a group with the most programs. */
export function topFields(programs: ProgramSummary[], group: string) {
  const fields = new Map<string, { key: string; name: string; count: number }>();
  for (const field of programs.flatMap(({ trades }) => trades)) {
    if (field.group !== group) continue;
    const { key, name } = field;
    fields.set(key, { key, name, count: (fields.get(key)?.count ?? 0) + 1 });
  }
  return [...fields.values()]
    .toSorted((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, SHOWN_FIELDS);
}

/** Programs with the soonest exact deadlines that haven't passed. Programs that
    only post a rough date aren't in `deadlines`, so they never show here. */
export function nextDeadlines(programs: ProgramSummary[], today: string) {
  return programs
    .flatMap((program) => {
      const date = nextDeadline(program.deadlines, today);
      return date ? [{ program, date }] : [];
    })
    .toSorted((a, b) => a.date.localeCompare(b.date))
    .slice(0, SHOWN_DEADLINES);
}

function Trust() {
  const badges: [LucideIcon, string][] = [
    [BadgeCheck, "Checked against official sources"],
    [CircleHelp, "Unknowns are labeled, not guessed"],
    [ShieldCheck, "Programs can't pay to change listings"],
  ];
  return (
    <Section title="Facts you can trust">
      <ul className="grid gap-4 sm:grid-cols-3">
        {badges.map(([Icon, text]) => (
          <li key={text} className="flex items-center gap-3 leading-snug font-medium">
            <Icon aria-hidden="true" className="size-5 shrink-0 text-primary" />
            {text}
          </li>
        ))}
      </ul>
      <p className="mt-6 text-muted">A person reviews samples and every flagged change.</p>
    </Section>
  );
}
