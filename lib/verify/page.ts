import { Parser } from "htmlparser2";
import { extractLinks, extractText, getDocumentProxy } from "unpdf";

export type Page = {
  /** Where the page was after any redirects. */
  url: string;
  text: string;
  /** Every link on the page, as a full address. */
  links: string[];
};

const SKIPPED = new Set(["script", "style", "noscript", "template", "svg", "iframe"]);
/** These don't break a line, so "<b>$</b>500" stays "$500". */
const INLINE = new Set(
  "a abbr b bdi bdo cite code data del dfn em font i ins kbd mark q s samp small span strong sub sup time u var wbr".split(" "),
);

/** The text and links a person would see on a page. */
export function readPage(html: string, url: string): Page {
  let text = "";
  let base = url;
  let skipping = 0;
  const hrefs: string[] = [];

  const parser = new Parser({
    onopentag(name, attributes) {
      if (SKIPPED.has(name)) skipping++;
      if (!INLINE.has(name)) text += "\n";
      if (name === "base" && attributes.href && URL.canParse(attributes.href, url)) {
        base = new URL(attributes.href, url).href;
      }
      if (name === "a" && attributes.href) hrefs.push(attributes.href);
      if (name === "form" && attributes.action) hrefs.push(attributes.action);
    },
    ontext(value) {
      if (skipping === 0) text += value;
    },
    onclosetag(name) {
      if (SKIPPED.has(name)) skipping--;
      if (!INLINE.has(name)) text += "\n";
    },
  });
  parser.end(html);

  return {
    url,
    text: text
      .split("\n")
      .map((line) => line.replace(/\s+/g, " ").trim())
      .filter(Boolean)
      .join("\n"),
    links: [
      ...new Set(
        hrefs
          .filter((href) => URL.canParse(href, base))
          .map((href) => new URL(href, base).href)
          .filter((href) => /^https?:/.test(href)),
      ),
    ],
  };
}

/** The text and links in a PDF, like a school's handbook. */
export async function readPdf(bytes: Uint8Array, url: string): Promise<Page> {
  const pdf = await getDocumentProxy(bytes, { verbosity: 0 });
  try {
    const { text } = await extractText(pdf);
    const { links } = await extractLinks(pdf);
    return {
      url,
      text: text.join("\n").trim(),
      links: [...new Set(links.flat().filter((link) => /^https?:/.test(link)))],
    };
  } finally {
    await pdf.loadingTask.destroy();
  }
}
