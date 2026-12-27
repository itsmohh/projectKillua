import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { repository } from "@/lib/data/repository";
import sitemap from "./sitemap";

describe("sitemap", () => {
  it("lists every page, trade and public program once", async () => {
    const urls = (await sitemap()).map(({ url }) => new URL(url).pathname);
    const folder = path.join(__dirname, "(listings)");
    // The crawler page is only for website owners who follow our crawler's link.
    const pages = readdirSync(folder).filter(
      (name) => name !== "crawler" && existsSync(path.join(folder, name, "page.tsx")),
    );
    const programs = await repository.listPrograms();

    expect(urls).toEqual(expect.arrayContaining(["/", ...pages.map((name) => `/${name}`)]));
    expect(urls).toContain("/career-training/welding");
    expect(urls).toEqual(
      expect.arrayContaining(programs.map(({ slug }) => `/programs/${slug}`)),
    );
    expect(urls).not.toContain("/crawler");
    expect(new Set(urls).size).toBe(urls.length);
  });
});
