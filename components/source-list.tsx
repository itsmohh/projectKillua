import Link from "next/link";
import type { Source } from "@/lib/data/schema";
import { formatDate } from "@/lib/format";
import { confirmations, factNames, sourcePages } from "@/lib/sources";

const linkClass =
  "text-blue-700 underline underline-offset-4 dark:text-blue-400";
const itemClass = "rounded-lg border border-zinc-300 p-4 dark:border-zinc-700";

/** Where each fact on a program page came from, with the words that back it up. */
export function SourceList({
  sources,
  about = "The facts on this page",
}: {
  sources: Source[];
  about?: string;
}) {
  return (
    <>
      <p>
        {about} come from these sources.{" "}
        <Link href="/how-we-verify" className={linkClass}>
          How we verify
        </Link>
      </p>
      <ul className="mt-4 space-y-3">
        {sourcePages(sources).map(({ url, retrievedAt, facts, quotes }) => (
          <li key={url} className={itemClass}>
            <a href={url} className={`${linkClass} break-words`}>
              {shortAddress(url)}
            </a>
            <UsedFor facts={facts} />
            <p className="text-sm">Checked {formatDate(retrievedAt)}</p>
            {quotes.length > 0 && (
              <details className="mt-1 text-sm">
                <summary className="cursor-pointer py-2 font-medium">
                  See the words we used
                </summary>
                <ul className="space-y-3">
                  {quotes.map((quote) => (
                    <li key={quote.text + quote.facts.join()}>
                      <span className="font-medium">{quote.facts.join(", ")}:</span>{" "}
                      &ldquo;{quote.text}&rdquo;
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </li>
        ))}
        {confirmations(sources).map((source) => (
          <li key={source.confirmedOn + source.quote} className={itemClass}>
            <p>
              {source.answeredBy} told us in writing: &ldquo;{source.quote}&rdquo;
            </p>
            <UsedFor facts={factNames(source.supports)} />
            <p className="text-sm">Answered {formatDate(source.confirmedOn)}</p>
          </li>
        ))}
      </ul>
    </>
  );
}

/** The address without "https://", cut off if it's very long. */
function shortAddress(url: string) {
  const address = url.replace(/^https?:\/\//, "");
  return address.length > 70 ? `${address.slice(0, 60)}…` : address;
}

function UsedFor({ facts }: { facts: string[] }) {
  return <p className="mt-2 text-sm">Used for: {facts.join(", ")}</p>;
}
