import { SITE_URL } from "./site";

/** Must match the check in supabase/migrations/…_create_error_reports.sql. */
export const MAX_MESSAGE_LENGTH = 2000;

/** A field people can't see. Spam bots fill it in, so we drop those reports. */
export const TRAP_FIELD = "website";

export type NewReport = {
  program_slug: string | null;
  page_url: string | null;
  message: string;
};

export type ReportCheck =
  | { result: "ok"; report: NewReport }
  | { result: "spam" }
  | { result: "invalid"; error: string };

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Checks the form on the server, since anyone can send one without our page. */
export function readReport(form: FormData): ReportCheck {
  const text = (name: string) => {
    const value = form.get(name);
    return typeof value === "string" ? value : "";
  };
  if (text(TRAP_FIELD) !== "") return { result: "spam" };

  // Forms send line breaks as two characters, which would count twice. Postgres
  // can't store the null character.
  const message = text("message").replace(/\r\n?/g, "\n").replaceAll("\0", "").trim();
  if (message === "") {
    return { result: "invalid", error: "Tell us what's wrong before you send." };
  }
  if (message.length > MAX_MESSAGE_LENGTH) {
    return {
      result: "invalid",
      error: `Please keep it under ${MAX_MESSAGE_LENGTH.toLocaleString("en-US")} characters.`,
    };
  }

  const slug = text("program");
  if (slug !== "" && (slug.length > 200 || !SLUG.test(slug))) {
    return { result: "invalid", error: "Pick a program from the list." };
  }
  return {
    result: "ok",
    report: {
      program_slug: slug || null,
      page_url: slug ? `${SITE_URL}/programs/${slug}` : null,
      message,
    },
  };
}
