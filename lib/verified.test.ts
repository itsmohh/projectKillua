import { describe, expect, it } from "vitest";
import { describeVerified } from "./verified";

describe("describeVerified", () => {
  it.each([
    ["2026-12-26", "fresh", "Last verified December 26, 2026"], // same day
    ["2027-01-25", "fresh", "Last verified December 26, 2026"], // 30 days
    ["2027-01-26", "aging", "Last verified December 26, 2026 · Over 30 days ago"],
    ["2027-02-24", "aging", "Last verified December 26, 2026 · Over 30 days ago"], // 60 days
    ["2027-02-25", "stale", "Last verified December 26, 2026 · May be out of date"],
  ])("on %s is %s", (today, level, label) => {
    expect(describeVerified("2026-12-26", today)).toMatchObject({ level, label });
  });

  it("keeps the warning in the short version", () => {
    expect(describeVerified("2026-12-26", "2026-12-27").short).toBe("Verified Dec 26, 2026");
    expect(describeVerified("2026-12-26", "2027-02-25").short).toBe(
      "Verified Dec 26, 2026 · May be out of date",
    );
  });
});
