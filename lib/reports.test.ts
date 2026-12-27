import { describe, expect, it } from "vitest";
import { MAX_MESSAGE_LENGTH, TRAP_FIELD, readReport } from "./reports";

const read = (fields: Record<string, string>) => {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.set(name, value);
  return readReport(form);
};

describe("readReport", () => {
  it("keeps only the message and the program", () => {
    expect(
      read({ message: " The cost is wrong.\r\n", program: "hvac-101", email: "a@b.example", status: "fixed" }),
    ).toEqual({
      result: "ok",
      report: {
        message: "The cost is wrong.",
        program_slug: "hvac-101",
        page_url: "https://projectskillua.vercel.app/programs/hvac-101",
      },
    });
  });

  it("allows a report that isn't about one program", () => {
    expect(read({ message: "Typo", program: "" })).toMatchObject({
      report: { program_slug: null, page_url: null },
    });
  });

  it("drops reports that fill in the hidden field", () => {
    expect(read({ message: "Buy now", [TRAP_FIELD]: "https://spam.example" })).toEqual({ result: "spam" });
  });

  it.each([
    ["no message", {}],
    ["only spaces", { message: " \r\n " }],
    ["too long", { message: "x".repeat(MAX_MESSAGE_LENGTH + 1) }],
    ["a made-up program address", { message: "Hi", program: "../../evil" }],
  ])("rejects %s", (_name, fields: Record<string, string>) => {
    expect(read(fields).result).toBe("invalid");
  });

  it("counts a line break as one character", () => {
    const message = "x\r\n".repeat(MAX_MESSAGE_LENGTH / 2 - 1) + "xx";
    expect(read({ message }).result).toBe("ok");
  });
});
