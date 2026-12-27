import { expect, it } from "vitest";
import { readContactEmail } from "./contact";

it("reads one email address", () => {
  expect(readContactEmail(" hello@example.org ")).toBe("hello@example.org");
});

it.each([undefined, "", "not an email", "a@example.org, b@example.org", "a@example.org?cc=b@example.org"])(
  "ignores %s",
  (value) => {
    expect(readContactEmail(value)).toBeNull();
  },
);
