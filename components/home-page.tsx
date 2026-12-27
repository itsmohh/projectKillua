import { ArrowRight, BadgeCheck, CircleHelp, Search, ShieldCheck, type LucideIcon } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { Card, cardLinkClass } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { Section } from "@/components/ui/section";
import { linkClass } from "@/components/ui/styles";
import type { EntryNeeds } from "@/lib/data/reference";
import { describeEntry } from "@/lib/entry-education";
import { formatDate, formatDayMonth, formatThousands } from "@/lib/format";
import {
  AGES,
  NO_FILTERS,
  exploreUrl,
  nextDeadline,
  type Filters,
  type ProgramSummary,
} from "@/lib/search";

const SHOWN_DEADLINES = 5;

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
      <div className="mt-12 grid gap-12 lg:grid-cols-[1fr_24rem]">
        <section aria-labelledby="paths" className="flex flex-col">
          <h2 id="paths" className="mb-4 text-xl leading-tight font-semibold sm:text-2xl">
            Browse by path
          </h2>
          <Paths programs={programs} />
        </section>
        <Deadlines programs={programs} today={today} />
      </div>
      {pay && <Pay pay={pay} />}
      <Trust />
    </div>
  );
}

/** A dark band as wide as the window. Its colors are in app/globals.css. */
function Hero() {
  return (
    <div
      data-hero
      className="relative left-1/2 -mt-8 w-screen -translate-x-1/2 px-4 pt-12 pb-14 sm:-mt-10 sm:pt-20 sm:pb-24"
    >
      <div className="mx-auto max-w-3xl sm:text-center">
        <h1 className="text-[2.75rem] leading-[1.02] font-semibold tracking-[-0.045em] sm:text-7xl">
          Find your next step after high school
        </h1>
        <p className="mt-5 text-lg text-muted sm:text-xl">
          Career training and pre-college programs in New Jersey, for ages 14 to 21.
        </p>

        <Form action="/explore" role="search" className="mt-8 sm:mt-10">
          <div className="flex items-center gap-2 rounded-card bg-white p-2 text-ink has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-primary">
            <Search aria-hidden="true" className="ml-2 size-5 shrink-0" />
            <input
              name="q"
              type="search"
              aria-label="Search programs"
              placeholder="Try welding"
              className="min-h-12 min-w-0 flex-1 bg-transparent text-lg outline-none placeholder:text-ink/70"
            />
            <button
              type="submit"
              className="min-h-12 rounded-control bg-forest px-5 font-medium text-white transition-colors hover:bg-ink focus-visible:outline-forest sm:px-6"
            >
              Search
            </button>
          </div>
          <fieldset className="mt-6">
            <legend className="font-medium sm:mx-auto">Your age</legend>
            <div className="mt-2 grid grid-cols-5 gap-2 sm:flex sm:justify-center">
              <Chip type="radio" name="age" value="" defaultChecked className="max-sm:col-span-2">
                Any age
              </Chip>
              {AGES.map((age) => (
                <Chip key={age} type="radio" name="age" value={age}>
                  {age}
                </Chip>
              ))}
            </div>
          </fieldset>
        </Form>
      </div>
    </div>
  );
}

function Paths({ programs }: { programs: ProgramSummary[] }) {
  const see = (filters: Partial<Filters>) => exploreUrl({ ...NO_FILTERS, ...filters });
  const college = programs.filter(({ category }) => category === "pre_college").length;
  const free = programs.filter(({ cost }) => cost === "free").length;
  const training = programs.length - college;
  const count = (n: number, kind: string) => `${n} ${kind}${n === 1 ? "program" : "programs"}`;
  const paths: [title: string, text: string, link: string, href: string, shown: boolean][] = [
    ["Career training", "Compare the pay, training and license rules for each field.", training > 0 ? count(training, "") : "See all fields", "/career-training", true],
    ["Pre-college", "Summer and school-year programs at New Jersey colleges.", count(college, ""), see({ path: "pre_college" }), college > 0],
    ["Free to attend", "Programs with no tuition.", count(free, "free "), see({ cost: "free" }), free > 0],
    ["Paying for it", "Grants, paid training and other ways to cover the cost.", "See your options", "/paying-for-it", true],
  ];
  return (
    <ul className="grid flex-1 gap-4 sm:grid-cols-2">
      {paths
        .filter(([, , , , shown]) => shown)
        .map(([title, text, link, href]) => (
          <Card as="li" tappable key={title} className="flex flex-col">
            <h3 className="text-lg font-semibold">
              <Link href={href} className={cardLinkClass}>
                {title}
              </Link>
            </h3>
            <p className="mt-1 text-muted">{text}</p>
            <p className="mt-auto flex items-center justify-between gap-2 pt-5 font-medium text-primary">
              {link}
              <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
            </p>
          </Card>
        ))}
    </ul>
  );
}

function Pay({ pay }: { pay: TradePay }) {
  return (
    <Section title="Know the pay before you start">
      <div className="grid gap-6 rounded-card border border-line bg-sunken p-6 md:grid-cols-[auto_1fr] md:items-center md:gap-12 md:p-8">
        <div>
          <p className="font-medium">{pay.job}</p>
          <p className="text-5xl leading-tight font-semibold tracking-[-0.03em] sm:text-6xl">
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
              See this field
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
    <section aria-labelledby="deadlines" className="self-start rounded-card border border-line">
      <h2 id="deadlines" className="border-b border-line px-5 py-4 text-lg font-semibold">
        Next deadlines
      </h2>
      <ul className="divide-y divide-line">
        {deadlines.map(({ program, date }) => {
          const { month, day } = formatDayMonth(date);
          return (
            <li key={program.slug}>
              <Link
                href={`/programs/${program.slug}`}
                className="flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-sunken"
              >
                <time dateTime={date} className="w-10 shrink-0 text-center">
                  <span className="sr-only">{formatDate(date)}</span>
                  <span aria-hidden="true" className="block text-xs font-medium text-muted uppercase">
                    {month}
                  </span>
                  <span aria-hidden="true" className="block text-xl leading-tight font-semibold">
                    {day}
                  </span>
                </time>
                <span className="min-w-0">
                  <span className="block leading-snug font-medium">{program.title}</span>
                  <span className="block text-sm text-muted">
                    {[program.provider, program.price].filter(Boolean).join(" · ")}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <p className="border-t border-line px-5 py-2">
        <Link href="/explore" className={`${linkClass} inline-block py-2`}>
          See all {programs.length} programs
        </Link>
      </p>
    </section>
  );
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
    </Section>
  );
}
