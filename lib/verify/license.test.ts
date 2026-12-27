import { describe, expect, it } from "vitest";
import type { License } from "../data/reference";
import type { GetPage } from "./crawler";
import { verifyLicense } from "./license";

const license: License = {
  rule: "You need a license.",
  name: null,
  steps: ["Be at least 21."],
  board: null,
  sources: [
    {
      url: "https://law.example/act",
      sourceType: "webpage",
      retrievedAt: "2026-12-01",
      supports: ["rule", "steps"],
      excerpt: "The person shall be 21 or more years of age",
      apiRecordId: null,
    },
  ],
  lastVerified: "2026-12-01",
};
const page =
  (text: string): GetPage =>
  async (url) => ({
    ok: true,
    page: { url, text, links: [] },
    validators: { etag: null, lastModified: null },
  });
const LAW = "The person shall be 21 or more years of age and employed.";

describe("verifyLicense", () => {
  it("updates the dates when every quote is still there", async () => {
    const result = await verifyLicense(license, page(LAW), "2027-01-15");
    expect(result.problems).toEqual([]);
    expect(result.license.lastVerified).toBe("2027-01-15");
    expect(result.license.sources[0]).toMatchObject({ retrievedAt: "2027-01-15" });
  });

  it("changes nothing when the law's words change", async () => {
    const result = await verifyLicense(license, page("The person shall be 18."), "2027-01-15");
    expect(result.problems.map(({ fact }) => fact)).toContain("rule, steps");
    expect(result.license).toBe(license);
  });

  it("notices a number the quote doesn't give", async () => {
    const wrong = { ...license, steps: ["Be at least 18."] };
    const { problems } = await verifyLicense(wrong, page(LAW), "2027-01-15");
    expect(problems).toEqual([{ fact: "steps", reason: "the source doesn't give 18" }]);
  });
});
