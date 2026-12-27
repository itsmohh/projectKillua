import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT_EMAIL } from "@/lib/site";

// Needs a legal review before the site grows (see docs/BUILD_PLAN.md, section
// 11). When what we collect changes, update this page and its date in the same PR.
const LAST_UPDATED = "December 27, 2026";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What we count, what we save, and what we never ask for.",
};

const linkClass =
  "text-blue-700 underline underline-offset-4 dark:text-blue-400";

export default function PrivacyPage() {
  return (
    <article className="space-y-10 leading-7">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">Privacy</h1>
        <p className="mt-2 text-lg">
          You can use this whole site without telling us who you are.
        </p>
        <p className="mt-2 text-sm">Last updated {LAST_UPDATED}</p>
      </header>

      <Section title="The short version">
        <ul className="list-disc space-y-2 pl-5">
          <li>No accounts, no ads and no cookies.</li>
          <li>We never ask for your name, email or phone number.</li>
          <li>We never sell your data.</li>
          <li>We count visits and clicks to see which programs help people.</li>
        </ul>
      </Section>

      <Section title="What we count">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Page visits.</strong> We count which pages people open.
          </li>
          <li>
            <strong>&ldquo;How to apply&rdquo; clicks.</strong> We save which
            program it was, the type of program and the date. We save nothing
            about who clicked.
          </li>
        </ul>
        <p>
          We don&apos;t save what you search for, the filters you pick (like your
          age) or the site you came from.
        </p>
        <p>
          Your filters do show in the page&apos;s web address, so you can save or
          share your results. Anyone you send that link to can see them.
        </p>
      </Section>

      <Section title="What Vercel records">
        <p>
          Vercel is the company that runs our website and counts page visits for
          us. With each visit, it may record:
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>Your rough location, such as your city</li>
          <li>Your browser, like Chrome or Safari</li>
          <li>Your type of device, like a phone or laptop, and its system</li>
        </ul>
        <p>
          We use this only as totals, like how many people visit on phones. To
          avoid counting you twice, Vercel makes a code from your
          device&apos;s request. It says it throws that away after 24 hours.
        </p>
        <p>
          Like every website, ours can only load if your device sends its internet
          address (IP address) and the page you want. Vercel handles that, and may
          keep it in short-term logs to run the site and keep it safe. You can
          read{" "}
          <a href="https://vercel.com/docs/analytics/privacy-policy" className={linkClass}>
            how Vercel counts visits
          </a>
          .
        </p>
      </Section>

      <Section title="When you report a mistake">
        <p>
          Our <Link href="/report" className={linkClass}>report form</Link> saves
          your message, the program you picked and the time you sent it. That&apos;s
          all. Please don&apos;t put your name or anything else about you in the
          message. If we see personal details, we&apos;ll delete the report.
        </p>
        <p>
          Reports and click counts are stored with Supabase, the company that runs
          our database.
        </p>
      </Section>

      <Section title="Links to other sites">
        <p>
          We link to schools, programs and government sites. Once you leave our
          site, their privacy rules apply. We tell them only that you came from
          our site, not which page you were on.
        </p>
      </Section>

      <Section title="Questions">
        {CONTACT_EMAIL ? (
          <p>
            Email us at{" "}
            <a href={`mailto:${CONTACT_EMAIL}`} className={`${linkClass} break-words`}>
              {CONTACT_EMAIL}
            </a>
            . If you&apos;re under 18, a parent or guardian can write to us too.
            We&apos;ll use your email address only to answer you.
          </p>
        ) : (
          <p>We&apos;re setting up an email address for privacy questions.</p>
        )}
        <p>
          If we change what we collect, we&apos;ll update this page and the date at
          the top.
        </p>
      </Section>
    </article>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}
