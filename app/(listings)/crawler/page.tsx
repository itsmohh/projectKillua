import type { Metadata } from "next";
import { ContactLink } from "@/components/contact-link";
import { PageTitle } from "@/components/ui/section";
import { CONTACT_EMAIL } from "@/lib/contact";
import { CRAWLER_NAME } from "@/lib/site";

// For website owners who see our crawler in their logs, so nothing links here.
// The crawler won't run unless this page is live (see lib/verify/crawler.ts).
export const metadata: Metadata = {
  title: "About our crawler",
  description: "What our web crawler reads, and how to keep it off your site.",
  robots: { index: false },
};

export default function CrawlerPage() {
  return (
    <article className="space-y-4">
      <PageTitle>About our crawler</PageTitle>
      <p className="text-lg">
        A crawler is a program that reads web pages. Ours is called{" "}
        <code className="font-semibold wrap-break-word">{CRAWLER_NAME}</code>. It reads
        public pages about training and college programs in New Jersey, so we can
        list them correctly and link to them.
      </p>
      <ul className="list-disc space-y-2 pl-5">
        <li>It follows the rules in your robots.txt file.</li>
        <li>It asks your site for one page at a time, at most once a second.</li>
        <li>It doesn&apos;t log in, fill out forms or collect personal information.</li>
      </ul>
      <p>To keep it off your site, add this to your robots.txt file:</p>
      <pre className="overflow-x-auto rounded-control bg-sunken p-4 text-sm">
        {`User-agent: ${CRAWLER_NAME}\nDisallow: /`}
      </pre>
      {CONTACT_EMAIL && (
        <p>
          Questions about the crawler, or a problem with it? Email{" "}
          <ContactLink email={CONTACT_EMAIL} />.
        </p>
      )}
    </article>
  );
}
