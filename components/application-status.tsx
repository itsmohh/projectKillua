import type { ProgramSummary } from "@/lib/search";

/** Whether people can apply, in the same corner of every card and row. */
export function ApplicationStatus({
  program: { applications, isOpen },
}: {
  program: Pick<ProgramSummary, "applications" | "isOpen">;
}) {
  if (applications === null) return null;
  return (
    <span className={`shrink-0 text-sm font-medium ${isOpen ? "text-primary" : "text-muted"}`}>
      {applications}
    </span>
  );
}
