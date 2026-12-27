import path from "node:path";
import { describe, expect, it } from "vitest";
import { readApplyClick } from "./apply-clicks";
import { createRepository } from "./data/repository";

const repository = createRepository(path.join(__dirname, "../data/_examples"), "2027-03-01");
const [program] = await repository.listPrograms();
const read = (body: string, headers = {}) =>
  readApplyClick(
    new Request("https://site.example/apply-click?age=16", { method: "POST", body, headers }),
    repository,
  );

describe("readApplyClick", () => {
  it("saves only the program and its type", async () => {
    const click = await read(program.slug, {
      "user-agent": "Phone",
      "x-forwarded-for": "192.0.2.1",
      referer: "https://site.example/explore?age=16",
      "sec-fetch-site": "same-origin",
    });
    expect(click).toEqual({ program_slug: program.slug, program_type: program.category });
  });

  it("ignores programs that don't exist", async () => {
    expect(await read("made-up-program")).toBeNull();
    expect(await read("")).toBeNull();
    expect(await read("x".repeat(5000))).toBeNull();
  });

  it("ignores clicks sent from other websites", async () => {
    expect(await read(program.slug, { "sec-fetch-site": "cross-site" })).toBeNull();
  });

  it("says unknown when we don't know the type", async () => {
    const request = new Request("https://site.example", { method: "POST", body: program.slug });
    const click = await readApplyClick(request, {
      getProgram: async () => ({ ...program, category: null }),
    });
    expect(click?.program_type).toBe("unknown");
  });
});
