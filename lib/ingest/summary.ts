import type { Candidate, Decisions } from "../data/candidates";
import type { OccupationsFile } from "../data/reference";
import type { Program, Provider } from "../data/schema";
import { applyDecisions, findLeads, type Lead } from "./leads";
import { providerKey } from "./names";

export type Snapshot = { candidates: Candidate[]; occupations: OccupationsFile };

/** Each source's name for the owner. */
const SOURCES = {
  "training-provider-results": "TrainingProviderResults.gov",
  scorecard: "College Scorecard",
};
const MAX_LISTED = 40;

/** What a weekly refresh found, in Markdown for its pull request. */
export function refreshSummary({
  before,
  after,
  programs,
  providers,
  decisions,
  failed,
  onHold = [],
}: {
  before: Snapshot;
  after: Snapshot;
  programs: Program[];
  providers: Provider[];
  decisions: Decisions;
  /** Sources that couldn't be read this time. Their old data was kept. */
  failed: string[];
  /** Trades we don't list programs for yet. */
  onHold?: string[];
}) {
  const lines: string[] = [];
  const list = (title: string, items: string[]) => {
    if (items.length === 0) return;
    lines.push(`## ${title}`, "", ...items.slice(0, MAX_LISTED).map((item) => `- ${item}`));
    if (items.length > MAX_LISTED) lines.push(`- …and ${items.length - MAX_LISTED} more`);
    lines.push("");
  };
  list(
    "Couldn't be updated",
    failed.map((name) => `**${name}.** We kept last week's data. The run's log says what went wrong.`),
  );

  const find = ({ candidates }: Snapshot) => findLeads(candidates, providers, programs);
  const [oldLeads, newLeads] = [find(before), find(after)];
  const oldKeys = new Set(oldLeads.flatMap(keys));
  const newKeys = new Set(newLeads.flatMap(keys));
  const isIn = (known: Set<string>, lead: Lead) => keys(lead).some((key) => known.has(key));
  const describe = (lead: Lead) => clean(`${lead.provider}, ${lead.city ?? "city unknown"}: ${lead.trade}`);
  const waiting = applyDecisions(
    newLeads.filter((lead) => lead.programSlugs.length === 0 && !onHold.includes(lead.trade)),
    decisions,
  ).kept;

  list("New programs to look into", waiting.filter((lead) => !isIn(oldKeys, lead)).map(describe));
  list(
    "Listed programs no longer in the official data",
    oldLeads
      .filter((lead) => lead.programSlugs.length > 0 && !isIn(newKeys, lead))
      .map((lead) => `${describe(lead)} (${lead.programSlugs.join(", ")}). It may have ended, so check its website`),
  );

  lines.push("## What changed in the data", "", "| Source | New | Updated | Gone |", "|---|---|---|---|");
  for (const [source, name] of Object.entries(SOURCES)) {
    const { added, changed, removed } = compare(
      before.candidates.filter((c) => c.source === source),
      after.candidates.filter((c) => c.source === source),
    );
    lines.push(`| ${name} | ${added} | ${changed} | ${removed} |`);
  }
  lines.push("", ...wages(before.occupations, after.occupations));
  return lines.join("\n");
}

/**
 * Every way to recognize a provider and trade. Sources spell the same school's
 * name differently, so one match is enough.
 */
function keys({ trade, candidates }: Lead) {
  return candidates.flatMap(({ id, provider }) =>
    [id, provider.ipedsUnitId, providerKey(provider.name, provider.city)]
      .filter(Boolean)
      .map((key) => `${key}|${trade}`),
  );
}

function compare(before: Candidate[], after: Candidate[]) {
  const text = (list: Candidate[]) => new Map(list.map((c) => [c.id, JSON.stringify(c)]));
  const [old, next] = [text(before), text(after)];
  return {
    added: [...next.keys()].filter((id) => !old.has(id)).length,
    changed: [...next].filter(([id, value]) => old.has(id) && old.get(id) !== value).length,
    removed: [...old.keys()].filter((id) => !next.has(id)).length,
  };
}

function wages(before: OccupationsFile, after: OccupationsFile) {
  if (JSON.stringify(before) === JSON.stringify(after)) {
    return [`New Jersey wages: no change (May ${after.year} data).`];
  }
  const usd = (value: number | null | undefined) =>
    value == null ? "not published" : `$${value.toLocaleString("en-US")}`;
  return [
    `New Jersey wages: now May ${after.year} data, was May ${before.year}.`,
    "",
    "| Job | Typical yearly pay before | After |",
    "|---|---|---|",
    ...after.occupations.map(({ soc, title, annualMedian }) => {
      const old = before.occupations.find((job) => job.soc === soc);
      return `| ${clean(title)} | ${usd(old?.annualMedian)} | ${usd(annualMedian)} |`;
    }),
    "",
    ...after.occupations.flatMap(({ soc, title, entry }) => {
      const old = before.occupations.find((job) => job.soc === soc)?.entry;
      const text = (needs: typeof entry) => clean(Object.values(needs).join(", "));
      return old && text(old) !== text(entry)
        ? [`- **${clean(title)}** now usually needs: ${text(entry)}. It was: ${text(old)}.`]
        : [];
    }),
  ];
}

/** Names come from outside files, so keep them from acting as Markdown. */
function clean(text: string) {
  return text.replace(/\s+/g, " ").replace(/[\\`*_[\]<>|#@]/g, (mark) => `&#${mark.charCodeAt(0)};`);
}
