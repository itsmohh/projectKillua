import { unzipSync } from "fflate";

/**
 * Reads the first sheet of an .xlsx file as one object per row, keyed by the
 * header row. Handles plain tables only: no formulas, dates or styles.
 */
export function* readRows(file: Uint8Array): Generator<Record<string, string>> {
  const SHEET = "xl/worksheets/sheet1.xml";
  const STRINGS = "xl/sharedStrings.xml";
  const parts = unzipSync(file, {
    filter: ({ name }) => name === SHEET || name === STRINGS,
  });
  if (!parts[SHEET]) throw new Error("The file has no first sheet");

  const decoder = new TextDecoder();
  const strings = parts[STRINGS]
    ? [...decoder.decode(parts[STRINGS]).matchAll(/<si(?:\s[^>]*)?>([\s\S]*?)<\/si>/g)].map(
        ([, item]) => joinText(item),
      )
    : [];

  let header: Map<string, string> | null = null;
  const sheet = decoder.decode(parts[SHEET]);
  for (const [, row] of sheet.matchAll(/<row(?:\s[^>]*)?>([\s\S]*?)<\/row>/g)) {
    const cells = new Map<string, string>();
    // Empty cells are self-closing: <c r="A1" s="1"/>.
    for (const [, attributes, body] of row.matchAll(
      /<c(\s[^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g,
    )) {
      const column = attributes.match(/\sr="([A-Z]+)\d+"/)?.[1];
      if (!column || !body) continue;
      const type = attributes.match(/\st="(\w+)"/)?.[1];
      const value = body.match(/<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/)?.[1];
      if (type === "inlineStr") cells.set(column, joinText(body));
      else if (value === undefined) continue;
      else cells.set(column, type === "s" ? strings[Number(value)] : decodeXml(value));
    }

    if (!header) {
      header = cells;
      continue;
    }
    const record: Record<string, string> = {};
    for (const [column, name] of header) record[name] = cells.get(column) ?? "";
    yield record;
  }
}

function joinText(xml: string) {
  return [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)]
    .map(([, text]) => decodeXml(text))
    .join("");
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};

function decodeXml(text: string) {
  return text.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (whole, code: string) => {
    if (code[0] !== "#") return ENTITIES[code] ?? whole;
    const isHex = code[1].toLowerCase() === "x";
    return String.fromCodePoint(
      parseInt(code.slice(isHex ? 2 : 1), isHex ? 16 : 10),
    );
  });
}
