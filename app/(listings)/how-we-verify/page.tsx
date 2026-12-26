import type { Metadata } from "next";
import { CRAWLER_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: "How we verify",
  description:
    "Where our program facts come from, how we check them, and how our web crawler works.",
};

export default function HowWeVerifyPage() {
  return (
    <article className="space-y-8 leading-7">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">How we verify</h1>
        <p className="mt-2 text-lg">
          Choosing what to do after high school is a big deal. You should be able
          to trust the facts you use.
        </p>
      </header>

      <Section title="Where our facts come from">
        <p>
          We use official government data, each program&apos;s own website, and
          written answers from the programs themselves. We don&apos;t use forums, review sites or &ldquo;best school&rdquo; lists.
          Every program page links to its sources.
        </p>
      </Section>

      <Section title="How we check them">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            For each fact from a website, we save the exact words that back it up.
          </li>
          <li>
            A computer check then opens the page again and makes sure those words
            are really there. It also compares numbers and dates, like costs and
            deadlines.
          </li>
          <li>
            Sometimes a program answers our questions by email. A computer
            can&apos;t check that, so we show you who answered, when, and their
            exact words. We ask again every 6 months.
          </li>
          <li>
            If we can&apos;t confirm something, we leave it out and say so. We
            don&apos;t guess.
          </li>
          <li>
            Each program page shows the date we last checked it.
          </li>
        </ul>
        <p>
          We can still make mistakes, and programs can change at any time. Always
          confirm the cost and deadline with the program before you apply.
        </p>
      </Section>

      <Section title="For website owners: our crawler" id="crawler">
        <p>
          A crawler is a program that reads web pages. Ours is called{" "}
          <code className="break-words font-semibold">{CRAWLER_NAME}</code>. It
          reads public pages about training and college programs in New Jersey, so
          we can list them correctly and link to them.
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>It follows the rules in your robots.txt file.</li>
          <li>It asks your site for one page at a time, at most once a second.</li>
          <li>It doesn&apos;t log in, fill out forms or collect personal information.</li>
        </ul>
        <p>To keep it off your site, add this to your robots.txt file:</p>
        <pre className="overflow-x-auto rounded-lg bg-zinc-100 p-4 text-sm dark:bg-zinc-900">
          {`User-agent: ${CRAWLER_NAME}\nDisallow: /`}
        </pre>
      </Section>
    </article>
  );
}

function Section({
  title,
  id,
  children,
}: {
  title: string;
  id?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="space-y-3">
      <h2 className="text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}
