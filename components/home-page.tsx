import { BadgeCheck, CircleHelp, Search, ShieldCheck, type LucideIcon } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { Card, cardLinkClass } from "@/components/ui/card";
import { Section } from "@/components/ui/section";
import { buttonClass, linkClass } from "@/components/ui/styles";
import { Finder } from "@/components/finder";
import { ProgramCard } from "@/components/program-card";
import type { EntryNeeds } from "@/lib/data/reference";
import { describeEntry } from "@/lib/entry-education";
import { finderFilters } from "@/lib/finder";
import { formatThousands } from "@/lib/format";
import {
  NO_FILTERS,
  exploreUrl,
  isTraining,
  nextDeadline,
  searchPrograms,
  type Filters,
  type ProgramSummary,
} from "@/lib/search";

const SHOWN_DEADLINES = 3;
const SHOWN_FIELDS = 8;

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
  return (
    // data-wide gives this page more room. See app/(listings)/layout.tsx.
    <div data-wide>
      <Hero />
      <Section title="Browse by path">
        <Paths programs={programs} />
      </Section>
      {programs.length > 0 && <Finder counts={countAnswers(programs, today)} />}
      <Deadlines programs={programs} today={today} />
      <Fields programs={programs} />
      {pay && <Pay pay={pay} />}
      <Trust />
    </div>
  );
}

/** How many programs each set of answers in the finder leads to. */
function countAnswers(programs: ProgramSummary[], today: string) {
  return Object.fromEntries(
    finderFilters().map((filters) => [
      exploreUrl(filters),
      searchPrograms(programs, filters, today).length,
    ]),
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
          Paid apprenticeships, career training and college programs for New Jersey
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
      </div>
    </div>
  );
}

/** Each path and how many programs its page lists. A program can be in more than one. */
function Paths({ programs }: { programs: ProgramSummary[] }) {
  const see = (filters: Partial<Filters>) => exploreUrl({ ...NO_FILTERS, ...filters });
  const count = (matches: (program: ProgramSummary) => boolean) => programs.filter(matches).length;
  const paths: [title: string, total: number, href: string][] = [
    // Counts the same programs as the "Career training" filter on Explore.
    ["Career training", count(isTraining), "/career-training"],
    ["Apprenticeships", count(({ category }) => category === "apprenticeship"), see({ path: "apprenticeship" })],
    ["Pre-college", count(({ category }) => category === "pre_college"), see({ path: "pre_college" })],
    ["Free to attend", count(({ cost }) => cost === "free"), see({ cost: "free" })],
  ];
  const shown = paths.filter(([, total]) => total > 0);
  return (
    <>
      {programs.length > 0 && (
        <p className="-mt-2 text-muted">
          {countPrograms(programs.length)} listed in New Jersey.{" "}
          <Link href="/explore" className={`${linkClass} inline-block py-1`}>
            See all
          </Link>
        </p>
      )}
      {shown.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {shown.map(([title, total, href]) => (
            <Card as="li" tappable key={title} className="sm:p-6">
              <h3 className="leading-snug font-medium sm:text-xl">
                <Link href={href} className={cardLinkClass}>
                  {title}
                </Link>
              </h3>
              <p className="mt-3 text-primary sm:mt-6">
                <span className="block text-3xl leading-tight font-medium sm:text-4xl">{total}</span>
                {total === 1 ? "program" : "programs"}
              </p>
            </Card>
          ))}
        </ul>
      )}
      <p className="flex flex-wrap gap-x-6">
        <Link href="/apprenticeships" className={`${linkClass} inline-block py-2`}>
          How apprenticeships work
        </Link>
        <Link href="/paying-for-it" className={`${linkClass} inline-block py-2`}>
          Ways to pay
        </Link>
      </p>
    </>
  );
}

const countPrograms = (total: number) => `${total} ${total === 1 ? "program" : "programs"}`;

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
      <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {deadlines.map(({ program }) => (
          <li key={program.slug}>
            <ProgramCard program={program} heading="h3" />
          </li>
        ))}
      </ul>
      <SeeAll href={exploreUrl({ ...NO_FILTERS, deadline: "open" })}>See everything open now</SeeAll>
    </Section>
  );
}

/** The career fields with the most programs. */
function Fields({ programs }: { programs: ProgramSummary[] }) {
  const fields = topFields(programs);
  if (fields.length === 0) return null;
  return (
    <Section title="Popular career fields">
      <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {fields.map(({ key, name, count }) => (
          <Card as="li" tappable key={key}>
            <Link href={`/career-training/${key}`} className={`${cardLinkClass} leading-snug font-medium`}>
              {name}
            </Link>
            <p className="mt-1 text-sm text-muted">
              {countPrograms(count)}
            </p>
          </Card>
        ))}
      </ul>
      <SeeAll href="/career-training">See all career fields</SeeAll>
    </Section>
  );
}

function SeeAll({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <p className="pt-3">
      <Link href={href} className={buttonClass("secondary")}>
        {children}
      </Link>
    </p>
  );
}

export function topFields(programs: ProgramSummary[]) {
  const fields = new Map<string, { key: string; name: string; count: number }>();
  for (const { key, name } of programs.flatMap(({ trades }) => trades)) {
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
