"use server";

import { readReport } from "@/lib/reports";
import { createClient } from "@/lib/supabase/server";

export type ReportState =
  | { status: "empty" }
  | { status: "sent"; program: string | null }
  | { status: "failed"; error: string; message: string; program: string };

const TIMEOUT_MS = 8000;

export async function sendReport(
  _previous: ReportState,
  form: FormData,
): Promise<ReportState> {
  const check = readReport(form);
  // Don't tell a bot that it was caught.
  if (check.result === "spam") return { status: "sent", program: null };

  // Send back what they typed, so they don't lose it.
  const fail = (error: string): ReportState => ({
    status: "failed",
    error,
    message: String(form.get("message") ?? ""),
    program: String(form.get("program") ?? ""),
  });
  if (check.result === "invalid") return fail(check.error);

  try {
    const supabase = await createClient();
    const { error } = await supabase
      .from("error_reports")
      .insert(check.report)
      .abortSignal(AbortSignal.timeout(TIMEOUT_MS));
    if (error) throw new Error(`${error.code} ${error.message}`);
  } catch (error) {
    // Never log the report itself.
    console.error("Couldn't save a report:", (error as Error).message);
    return fail("Something went wrong and we didn't get your report. Please try again.");
  }
  return { status: "sent", program: check.report.program_slug };
}
