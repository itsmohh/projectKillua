import Form from "next/form";
import Link from "next/link";
import {
  AGES,
  NO_FILTERS,
  exploreUrl,
  type Filters,
  type ProgramSummary,
} from "@/lib/search";
import { ProgramCard } from "./program-card";

const linkClass =
  "text-blue-700 underline underline-offset-4 dark:text-blue-400";
const fieldClass =
  "mt-1 block w-full rounded-lg border border-zinc-500 bg-background px-3 py-2.5 text-base placeholder:text-zinc-600 dark:placeholder:text-zinc-400";
const SHOWN_DEADLINES = 3;

export function HomePage({
  programs,
  today,
}: {
  programs: ProgramSummary[];
  today: string;
}) {
  const see = (filters: Partial<Filters>) => exploreUrl({ ...NO_FILTERS, ...filters });
  const college = programs.filter(({ category }) => category === "pre_college").length;
  const free = programs.filter(({ cost }) => cost === "free").length;
  const deadlines = nextDeadlines(programs, today);

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        Find your next step after high school
      </h1>
      <p className="mt-3 text-lg">
        Trade training and pre-college programs in New Jersey for ages 14 to 21.
        See the cost, who can apply, and where every fact comes from.
      </p>

      <Form
        action="/explore"
        role="search"
        className="mt-6 grid gap-3 sm:grid-cols-[1fr_10rem_auto] sm:items-end"
      >
        <div>
          <label htmlFor="home-q" className="text-sm font-medium">
            What are you looking for?
          </label>
          <input
            id="home-q"
            name="q"
            type="search"
            placeholder="Welding, Newark, college…"
            className={fieldClass}
          />
        </div>
        <div>
          <label htmlFor="home-age" className="text-sm font-medium">
            Your age
          </label>
          <select id="home-age" name="age" className={fieldClass}>
            <option value="">Any age</option>
            {AGES.map((age) => (
              <option key={age}>{age}</option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          className="rounded-lg bg-blue-700 px-5 py-2.5 font-semibold text-white hover:bg-blue-800"
        >
          Find programs
        </button>
      </Form>

      <Section title="Where do you want to start?">
        <ul className="grid gap-4 sm:grid-cols-2">
          <PathCard href="/trades" title="Learn a trade">
            Train for hands-on work, like wiring homes or welding. See what each
            job pays in New Jersey and how to start.
          </PathCard>
          {college > 0 && (
            <PathCard href={see({ path: "pre_college" })} title="Try out college">
              Take college classes or see campus life while you&apos;re still in
              high school. We list {college}{" "}
              {college === 1 ? "program" : "programs"}.
            </PathCard>
          )}
          {free > 0 && (
            <PathCard href={see({ cost: "free" })} title="Find something free">
              {free === 1 ? "1 program doesn't" : `${free} programs don't`} charge
              tuition.
            </PathCard>
          )}
          <PathCard href="/paying-for-it" title="Pay for it">
            Get paid while you train, or find grants that help with the cost.
          </PathCard>
        </ul>
      </Section>

      {deadlines.length > 0 && (
        <Section title="Next deadlines">
          <ul className="space-y-4">
            {deadlines.map((program) => (
              <li key={program.slug}>
                <ProgramCard program={program} heading="h3" />
              </li>
            ))}
          </ul>
          <p className="mt-4">
            <Link href="/explore" className={`${linkClass} inline-block py-2`}>
              See all {programs.length} programs
            </Link>
          </p>
        </Section>
      )}

      <Section title="Why you can trust this">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            Every fact is checked against its official source, and a person
            reviews before anything goes live.
          </li>
          <li>If we can&apos;t confirm something, we say so. We don&apos;t guess.</li>
          <li>
            Programs can&apos;t pay to be listed or to change what we say about
            them. Any sponsored placement will always be clearly labeled.
          </li>
        </ul>
        <p className="mt-3">
          <Link href="/how-we-verify" className={`${linkClass} inline-block py-1`}>
            See how we verify
          </Link>
        </p>
      </Section>
    </>
  );
}

/** Programs with the soonest exact deadlines that haven't passed. */
export function nextDeadlines(programs: ProgramSummary[], today: string) {
  return programs
    .flatMap((program) => {
      const next = program.deadlines.filter((date) => date >= today).toSorted()[0];
      return next ? [{ program, next }] : [];
    })
    .toSorted((a, b) => a.next.localeCompare(b.next))
    .slice(0, SHOWN_DEADLINES)
    .map(({ program }) => program);
}

function PathCard({
  href,
  title,
  children,
}: {
  href: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <li className="relative rounded-xl border border-zinc-300 p-4 focus-within:border-blue-700 hover:border-blue-700 dark:border-zinc-700 dark:focus-within:border-blue-400 dark:hover:border-blue-400">
      <h3 className="text-lg font-semibold">
        <Link href={href} className="after:absolute after:inset-0 after:rounded-xl">
          {title}
        </Link>
      </h3>
      <p className="mt-1">{children}</p>
    </li>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="mb-3 text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}
