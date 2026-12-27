import { BadgeCheck, CircleHelp, Search, ShieldCheck, type LucideIcon } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { Chip } from "@/components/ui/chip";
import { PATHS, costPath, type Path } from "@/components/ui/paths";
import { Section } from "@/components/ui/section";
import { buttonClass, linkClass } from "@/components/ui/styles";
import { Tag } from "@/components/ui/tag";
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

/** A trade's pay, for the big tile. */
export type TradePay = { href: string; job: string; annualMedian: number; year: number };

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
      <Section title="Where do you want to start?">
        <Tiles programs={programs} pay={pay} />
      </Section>
      <Deadlines programs={programs} today={today} />
      <Trust />
    </div>
  );
}

function Hero() {
  return (
    <div className="grid items-center gap-10 lg:grid-cols-[1fr_18rem]">
      <div>
        <h1 className="text-[3.25rem] leading-[0.98] font-extrabold tracking-[-0.035em] sm:text-7xl">
          What&apos;s your{" "}
          <span className="mt-1.5 inline-block -rotate-1 rounded-control bg-trades px-3 pb-1.5 text-ink">
            next move?
          </span>
        </h1>
        <p className="mt-5 text-lg">
          Trade training and pre-college programs in New Jersey, for ages 14 to 21.
        </p>

        <Form action="/explore" role="search" className="mt-6">
          <label htmlFor="home-q" className="font-bold">
            What are you looking for?
          </label>
          <input
            id="home-q"
            name="q"
            type="search"
            placeholder="Welding, Newark, college…"
            className="mt-2 block min-h-14 w-full rounded-control border-2 border-foreground bg-surface px-4 text-lg placeholder:text-muted"
          />
          <fieldset className="mt-5">
            <legend className="font-bold">How old are you?</legend>
            <div className="mt-2 grid grid-cols-5 gap-2 sm:flex">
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
          <button type="submit" className={`${buttonClass()} mt-5 min-h-14 w-full text-lg sm:w-auto sm:px-8`}>
            <Search aria-hidden="true" className="size-5" />
            Find programs
          </button>
        </Form>
      </div>
      <Shapes />
    </div>
  );
}

/** Decoration for wide screens: each path's icon on its color. */
function Shapes() {
  const shapes: [Path, string][] = [
    ["trades", "col-span-2 rounded-card"],
    ["college", "rounded-full"],
    ["free", "rounded-full"],
    ["earn", "rounded-card"],
    ["aid", "rounded-card"],
  ];
  return (
    <div aria-hidden="true" className="hidden rotate-3 grid-cols-2 gap-4 lg:grid">
      {shapes.map(([path, shape]) => {
        const { icon: Icon, color } = PATHS[path];
        return (
          <div key={path} className={`flex h-34 items-center justify-center text-ink ${color} ${shape}`}>
            <Icon className="size-14" />
          </div>
        );
      })}
    </div>
  );
}

function Tiles({ programs, pay }: { programs: ProgramSummary[]; pay: TradePay | null }) {
  const see = (filters: Partial<Filters>) => exploreUrl({ ...NO_FILTERS, ...filters });
  const college = programs.filter(({ category }) => category === "pre_college").length;
  const free = programs.filter(({ cost }) => cost === "free").length;

  return (
    <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-flow-dense lg:grid-cols-4">
      {pay && (
        <Tile path="trades" href={pay.href} className="col-span-2 lg:row-span-2">
          <span className="text-xl font-bold">{pay.job}</span>
          <Big className="text-7xl lg:text-8xl">{formatThousands(pay.annualMedian)}</Big>
          <span className="text-lg font-bold">median pay in NJ</span>
          <span className="mt-2 text-sm">
            Half earn more and half earn less. It isn&apos;t starting pay. From the
            U.S. Bureau of Labor Statistics, May {pay.year}.
          </span>
        </Tile>
      )}
      {college > 0 && (
        <Tile path="college" href={see({ path: "pre_college" })} className="col-span-2">
          <Big className="text-6xl">{college}</Big>
          <span className="text-lg font-bold">
            pre-college {college === 1 ? "program" : "programs"}
          </span>
        </Tile>
      )}
      {free > 0 && (
        <Tile path="free" href={see({ cost: "free" })}>
          <Big className="text-6xl">{free}</Big>
          <span className="text-lg leading-tight font-bold">
            free {free === 1 ? "program" : "programs"}
          </span>
        </Tile>
      )}
      <Tile path="aid" href="/paying-for-it">
        <span className="font-display text-2xl leading-none font-extrabold text-balance sm:text-3xl">
          Paying for it
        </span>
        <span className="mt-1 leading-tight">Grants and other help</span>
      </Tile>
    </ul>
  );
}

function Tile({
  path,
  href,
  className = "",
  children,
}: {
  path: Path;
  href: string;
  className?: string;
  children: React.ReactNode;
}) {
  const { icon: Icon, color } = PATHS[path];
  return (
    <li className={className}>
      <Link
        href={href}
        className={`flex h-full min-h-44 flex-col rounded-card p-5 text-ink shadow-card ${color}`}
      >
        <Icon aria-hidden="true" className="mb-6 size-8" />
        <span className="mt-auto flex flex-col">{children}</span>
      </Link>
    </li>
  );
}

function Big({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <span className={`font-display leading-none font-extrabold tracking-[-0.04em] ${className}`}>
      {children}
    </span>
  );
}

function Deadlines({ programs, today }: { programs: ProgramSummary[]; today: string }) {
  const deadlines = nextDeadlines(programs, today);
  if (deadlines.length === 0) return null;
  return (
    <Section title="Next deadlines">
      <ul className="grid gap-3 lg:grid-cols-5">
        {deadlines.map(({ program, date }) => {
          const { month, day } = formatDayMonth(date);
          return (
            <li key={program.slug}>
              <Link
                href={`/programs/${program.slug}`}
                className="flex h-full items-center gap-4 rounded-card border-2 border-transparent bg-surface p-3 shadow-card transition-colors hover:border-foreground lg:flex-col lg:items-start lg:p-4"
              >
                <time
                  dateTime={date}
                  className="flex size-18 shrink-0 flex-col items-center justify-center rounded-control bg-foreground text-background"
                >
                  <span className="sr-only">{formatDate(date)}</span>
                  <span aria-hidden="true" className="text-sm leading-none font-bold uppercase">
                    {month}
                  </span>
                  <span aria-hidden="true" className="font-display text-4xl leading-none font-extrabold">
                    {day}
                  </span>
                </time>
                <span className="flex flex-col items-start gap-2 lg:h-full lg:justify-between">
                  <span className="leading-tight font-bold">{program.title}</span>
                  {program.price && <Tag path={costPath(program.cost)}>{program.price}</Tag>}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <p>
        <Link href="/explore" className={`${linkClass} inline-block py-2`}>
          See all {programs.length} programs
        </Link>
      </p>
    </Section>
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
      <Link
        href="/how-we-verify"
        className="block rounded-card border-2 border-transparent bg-sunken p-5 transition-colors hover:border-foreground"
      >
        <span className="grid gap-4 sm:grid-cols-3">
          {badges.map(([Icon, text]) => (
            <span key={text} className="flex items-center gap-3 leading-tight font-bold">
              <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-good text-on-good">
                <Icon aria-hidden="true" className="size-6" />
              </span>
              {text}
            </span>
          ))}
        </span>
        <span className="mt-4 inline-block font-medium text-primary underline underline-offset-4">
          See how we verify
        </span>
      </Link>
    </Section>
  );
}
