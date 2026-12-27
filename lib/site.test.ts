import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { SITE_NAME } from "./site";

it("writes the site's name in one place, so it's easy to change", () => {
  const root = path.join(__dirname, "..");
  const copies = ["app", "components", "lib"]
    .flatMap((folder) =>
      readdirSync(path.join(root, folder), { recursive: true, encoding: "utf8" }).map((file) =>
        path.join(folder, file),
      ),
    )
    .filter((file) => /\.tsx?$/.test(file))
    .filter((file) => readFileSync(path.join(root, file), "utf8").includes(SITE_NAME));
  expect(copies).toEqual([path.join("lib", "site.ts")]);
});
