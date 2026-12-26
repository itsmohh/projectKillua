import type { Offering, Program } from "./schema";

/**
 * Works out an offering's status from its dates. The status stored in the file
 * is used only when the dates don't settle it, or when it's "closed", since a
 * program can fill up before its deadline. `today` is YYYY-MM-DD.
 */
export function offeringStatus(
  offering: Offering,
  today: string,
): Offering["status"] {
  const { applicationOpens, applicationDeadline, endDate, status } = offering;

  if (status === "closed") return "closed";
  if (applicationDeadline !== null && applicationDeadline < today) return "closed";
  if (endDate !== null && endDate < today) return "closed";
  if (applicationOpens !== null) {
    return applicationOpens > today ? "upcoming" : "open";
  }
  return status;
}

/** Applies today's statuses. A program whose offerings are all closed is closed. */
export function withCurrentStatus(program: Program, today: string): Program {
  const offerings = program.offerings.map((offering) => ({
    ...offering,
    status: offeringStatus(offering, today),
  }));
  const allClosed =
    offerings.length > 0 && offerings.every((o) => o.status === "closed");

  return {
    ...program,
    offerings,
    status:
      program.status === "published" && allClosed ? "closed" : program.status,
  };
}
