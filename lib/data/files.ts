import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

export type DataFile = {
  /** Path inside the data folder, e.g. "programs/nj/example.json". */
  path: string;
  /** Upper-case state code taken from the folder name. */
  state: string;
  /** File name without ".json". */
  slug: string;
  text: string;
};

/**
 * Reads <dataDir>/<kind>/<state>/<slug>.json. Reads are synchronous so Next.js
 * can prerender pages that use them.
 */
export function readDataFiles(
  dataDir: string,
  kind: "providers" | "programs",
): DataFile[] {
  const root = path.join(dataDir, kind);
  if (!existsSync(root)) return [];

  return readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((folder) =>
      readdirSync(path.join(root, folder.name))
        .filter((name) => name.endsWith(".json"))
        .map((name) => ({
          path: `${kind}/${folder.name}/${name}`,
          state: folder.name.toUpperCase(),
          slug: name.slice(0, -".json".length),
          text: readFileSync(path.join(root, folder.name, name), "utf8"),
        })),
    )
    .sort((a, b) => (a.path < b.path ? -1 : 1));
}
