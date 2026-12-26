/** Reads CSV text as one object per row, keyed by the header row. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [[]];
  // Each match is one cell, plus the comma, line break or end that follows it.
  for (const [, quoted, plain, end] of text
    .replace(/^\uFEFF/, "")
    .matchAll(/(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r?\n|$)/g)) {
    rows.at(-1)!.push(quoted?.replaceAll('""', '"') ?? plain);
    if (end !== "," && end !== "") rows.push([]);
  }
  const [header, ...body] = rows.filter((row) => row.some((cell) => cell !== ""));
  return body.map((row) =>
    Object.fromEntries(header.map((name, i) => [name, row[i] ?? ""])),
  );
}
