import { coverageReport } from "./coverage";
import type { Candidate, Decisions } from "./data/candidates";
import { daysBetween } from "./data/dates";
import { FRESH_DAYS } from "./data/limits";
import type { Program, Provider } from "./data/schema";
import type { Universe } from "./data/universe";
import type { ValidationResult } from "./data/validate";
import { gapsReport } from "./gaps";
import { applyDecisions, findLeads } from "./ingest/leads";
import { MAX_DEEP_CHECKS } from "./schedule/run";
import { isDone, type State } from "./schedule/state";
import { valuesCoverage } from "./values";

/** The programs that were waiting to be read again, and now have been. */
export function recheckedListings(
  { schedule }: State,
  listings: Map<string, Program | Provider>,
): Set<string> {
  return new Set(
    schedule.queue
      .filter((item) => isDone(item, listings.get(item.listing)))
      .map((item) => item.listing),
  );
}

/** The report at the top of every updater pull request, in Markdown. */
export function healthReport({
  programs,
  providers,
  state,
  validation,
  candidates,
  decisions,
  universe,
  today,
}: {
  programs: Program[];
  providers: Provider[];
  state: State;
  validation: ValidationResult;
  candidates: Candidate[];
  decisions: Decisions;
  universe: Universe;
  today: string;
}) {
  const listings = new Map([...programs, ...providers].map((record) => [record.slug, record]));
  const published = programs.filter(({ status }) => status === "published");
  const fresh = published.filter(
    ({ lastVerified }) => lastVerified !== null && daysBetween(lastVerified, today) <= FRESH_DAYS,
  );
  const share = published.length ? Math.round((100 * fresh.length) / published.length) : 0;
  const done = recheckedListings(state, listings).size;
  const waiting = state.schedule.queue.length - done;
  const broken = Object.entries(state.pages).filter(([, page]) => page.broken);
  const leads = applyDecisions(
    findLeads(candidates, providers, programs).filter((lead) => lead.programSlugs.length === 0),
    decisions,
  ).kept;

  const errors = [...validation.errors, ...validation.overdue];
  const lines = [
    "## Data health",
    "",
    "| | |",
    "|---|---|",
    `| Published programs checked in the last ${FRESH_DAYS} days | ${fresh.length} of ${published.length} (${share}%) |`,
    `| Broken links | ${broken.length} |`,
    `| Drafts waiting | ${programs.filter(({ status }) => status === "draft").length} |`,
    `| Listings read again this run | ${done} (limit ${MAX_DEEP_CHECKS}) |`,
    `| Still waiting to be read again | ${waiting} |`,
    `| New programs we could look into | ${leads.length} |`,
    `| Last scheduler run | ${state.schedule.lastRun ?? "never"} |`,
    "",
    ...valuesCoverage(programs),
    "",
    ...gapsReport(programs, today),
    "",
    ...coverageReport(universe, providers, programs),
  ];
  const list = (title: string, items: string[]) => {
    if (items.length > 0) lines.push("", `**${title}**`, "", ...items.map((item) => `- ${item}`));
  };
  list("Errors to fix", errors);
  list("Warnings", validation.warnings);
  list(
    "Broken links",
    broken.map(([url, page]) => `${url}: ${page.problem}`),
  );
  return { text: lines.join("\n"), failed: errors.length > 0 };
}
