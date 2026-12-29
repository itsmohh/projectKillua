import type { Candidate } from "../data/candidates";
import { confirmationExpires } from "../data/dates";
import { programFacts, providerFacts } from "../data/facts";
import type { Program, Provider, Source } from "../data/schema";
import type { GetPage } from "./crawler";
import {
  hasAmount,
  hasDate,
  hasExcerpt,
  hasGrades,
  hasNumber,
  missingNumbers,
  normalize,
  sameMonths,
  saysPayType,
  saysOpen,
} from "./match";
import type { Page } from "./page";

export type Problem = {
  /** The fact's path, like "cost.tuitionUsd". See facts.ts. */
  fact: string;
  reason: string;
};

export type Verification = {
  /** Facts that aren't backed up. They must be blanked. */
  failed: Problem[];
  /** Facts we couldn't check this time, for example because a site was down. */
  unchecked: Problem[];
  /** Sources that no longer back up anything. */
  badSources: Source[];
};

type Checked =
  | { source: Source; state: "ok"; evidence: string; page: Page | null }
  | { source: Source; state: "failed" | "unchecked"; reason: string };
type Good = Extract<Checked, { state: "ok" }>;

/**
 * Checks a program or provider against its sources: each excerpt has to be on
 * its page, and each number, date and link has to be in what the source says.
 *
 * This proves the words are really there. It can't prove they were understood
 * correctly, so every new listing also gets a second reading: by an independent
 * review, or by the owner (CLAUDE.md, rule 11).
 */
export async function verifyRecord(
  record: Program | Provider,
  getPage: GetPage,
  candidates: Candidate[],
  today: string,
): Promise<Verification> {
  const checked: Checked[] = [];
  for (const source of record.sources) {
    checked.push(await checkSource(source, getPage, candidates, today));
  }

  const failed: Problem[] = [];
  const unchecked: Problem[] = [];
  const isProgram = "providerSlug" in record;
  const facts = isProgram ? programFacts(record) : providerFacts(record);

  for (const fact of facts) {
    const sources = checked.filter(({ source }) => source.supports.includes(fact));
    const good = sources.filter((c): c is Good => c.state === "ok");
    const pending = sources.find((c) => c.state === "unchecked");

    const reason =
      good.length > 0
        ? checkValue(fact, valueAt(record, fact), good)
        : (sources.find((c) => c.state === "failed") as { reason?: string } | undefined)
            ?.reason ?? "it has no source";
    if (reason === null) continue;
    if (pending && pending.state !== "ok") {
      unchecked.push({ fact, reason: pending.reason });
    } else {
      failed.push({ fact, reason });
    }
  }

  // Our own wording mustn't add numbers or dates that no source gives.
  if (isProgram) {
    const evidence = checked.map((c) => (c.state === "ok" ? c.evidence : "")).join("\n");
    const pending = checked.some((c) => c.state === "unchecked");
    for (const fact of ["summary", "description"] as const) {
      const missing = missingNumbers(evidence, record[fact] ?? "");
      if (missing.length === 0) continue;
      (pending ? unchecked : failed).push({
        fact,
        reason: `no source gives ${missing.join(", ")}`,
      });
    }
  }

  return {
    failed,
    unchecked,
    badSources: checked.filter((c) => c.state === "failed").map((c) => c.source),
  };
}

export async function checkSource(
  source: Source,
  getPage: GetPage,
  candidates: Candidate[],
  today: string,
): Promise<Checked> {
  // Nothing to look up, so all we can check is that the quote gives the fact.
  if (source.sourceType === "provider_confirmation") {
    return confirmationExpires(source.confirmedOn) < today
      ? {
          source,
          state: "unchecked",
          reason: `${source.answeredBy} last confirmed it on ${source.confirmedOn}, so ask again`,
        }
      : { source, state: "ok", evidence: source.quote, page: null };
  }

  if (source.sourceType !== "webpage") {
    const found = candidates.find(
      ({ record }) =>
        record.url === source.url && record.recordId === source.apiRecordId,
    );
    return found && !found.discoveryOnly
      ? { source, state: "ok", evidence: recordText(found), page: null }
      : {
          source,
          state: "failed",
          reason: `no saved record ${source.apiRecordId ?? "(no ID)"} from ${source.url}`,
        };
  }

  const result = await getPage(source.url);
  if (!result.ok) {
    return {
      source,
      state: result.gone ? "failed" : "unchecked",
      reason: `${source.url}: ${result.reason}`,
    };
  }
  const excerpt = source.excerpt ?? "";
  return hasExcerpt(result.page.text, excerpt)
    ? { source, state: "ok", evidence: excerpt, page: result.page }
    : { source, state: "failed", reason: `${source.url} doesn't say "${excerpt}"` };
}

/** What an official record says, one fact per line. Leaves out our own labels. */
function recordText({ title, credential, provider }: Candidate) {
  const { name, city, state, zip, website } = provider;
  return [title, credential, name, city, state, zip, website].filter(Boolean).join("\n");
}

/** Why the value isn't backed up, or null if it is. */
export function checkValue(fact: string, value: unknown, good: Good[]): string | null {
  const evidence = good.map((c) => c.evidence).join("\n");
  const no = (what: string) => `the source doesn't give ${what}`;

  switch (fact.split(".").at(-1)) {
    case "applicationOpens":
    case "applicationDeadline":
    case "startDate":
    case "endDate":
      return hasDate(evidence, value as string) ? null : no(`the date ${value}`);
    case "minAge":
    case "maxAge":
      return hasNumber(evidence, value as number) ? null : no(`the number ${value}`);
    case "gradeLevels":
      return hasGrades(evidence, value as number[]) ? null : no(`grades ${value}`);
    case "payType":
      return saysPayType(evidence, value as string) ? null : no(`${value} pay`);
    case "payYear":
      return hasNumber(evidence, value as number) ? null : no(`the year ${value}`);
    case "payUsd":
    case "payMaxUsd":
    case "tuitionUsd":
    case "perCreditUsd":
      return hasAmount(evidence, value as number) ? null : no(`the amount $${value}`);
    case "applicationDeadlineApprox":
      return sameMonths(evidence, value as string) ? null : no(`"${value}"`);
    case "status":
      return saysOpen(evidence) ? null : "the source doesn't clearly say applications are open";
    case "url":
    case "website":
      return good.some((c) => backsUrl(c, value as string))
        ? null
        : `${value} isn't the source page or a link on it`;
  }

  const texts = (Array.isArray(value) ? value : [value]).filter(
    (item): item is string => typeof item === "string",
  );
  const missing = texts.flatMap((text) => missingNumbers(evidence, text));
  if (missing.length > 0) return no(missing.join(", "));

  // An official record holds the value itself, so it has to be the same.
  if (good.every((c) => c.source.sourceType === "api" || c.source.sourceType === "dataset")) {
    const lines = evidence.split("\n").map((line) => normalize(line).toLowerCase());
    const absent = texts.filter((text) => !lines.includes(normalize(text).toLowerCase()));
    if (absent.length > 0 || texts.length === 0) return no(`"${absent.join(", ") || value}"`);
  }
  return null;
}

function backsUrl({ page, evidence }: Good, value: string) {
  const known = page ? [page.url, ...page.links] : linksIn(evidence);
  if (known.some((link) => sameUrl(link, value))) return true;
  // A provider's website is the home page of the site we read.
  const { origin, pathname } = new URL(value);
  return page !== null && pathname === "/" && new URL(page.url).origin === origin;
}

/** People often write "www.example.org/apply." with no https and a full stop. */
function linksIn(text: string) {
  return text
    .split(/\s+/)
    .map((word) => word.replace(/^[(<"“]+|[)>"”.,;:!?]+$/g, ""))
    .map((word) => (/^https?:/i.test(word) ? word : `https://${word}`));
}

function sameUrl(a: string, b: string) {
  const simple = (address: string) => {
    if (!URL.canParse(address)) return address;
    const { host, pathname, search } = new URL(address);
    return host.replace(/^www\./, "") + pathname.replace(/\/$/, "") + search;
  };
  return simple(a) === simple(b);
}

type Json = Record<string, unknown>;

/** The object and key a fact's path points to. */
function locate(record: Json, fact: string): { parent: Json; key: string } {
  const path = fact.split(".");
  const key = path.pop()!;
  if (path[0] === "offerings") {
    const offerings = record.offerings as Json[];
    return { parent: offerings.find((offering) => offering.id === path[1])!, key };
  }
  return { parent: path.reduce((at, part) => at[part] as Json, record), key };
}

function valueAt(record: Program | Provider, fact: string) {
  const { parent, key } = locate(record as Json, fact);
  return parent[key];
}

const PAY_FACTS = ["job.payType", "job.payUsd", "job.payMaxUsd", "job.payYear"];

/** A listing can't exist without these, so a person has to fix them. */
const CANT_BE_BLANK = /^(title|name|state|offerings\.[^.]+\.term)$/;
const NEEDED_TO_PUBLISH = [
  "summary",
  "location.format",
  "cost.type",
  "howToApply.url",
];

/**
 * A copy of the file's JSON with failed facts blanked and their sources
 * dropped. A program that loses something it needs goes back to draft. If
 * everything left was checked, it's marked as verified today.
 */
export function applyVerification(json: Json, result: Verification, today: string): Json {
  const record = structuredClone(json);
  const blanked = new Set<string>();
  let needsPerson = false;

  // One part of the pay means nothing without the rest.
  const lost = result.failed.map(({ fact }) => fact);
  const pay = lost.some((fact) => PAY_FACTS.includes(fact))
    ? PAY_FACTS.filter((fact) => !lost.includes(fact) && valueAt(json as Program, fact) != null)
    : [];

  for (const fact of [...lost, ...pay]) {
    if (CANT_BE_BLANK.test(fact)) {
      needsPerson = true;
      continue;
    }
    const { parent, key } = locate(record, fact);
    parent[key] = key === "status" ? "unknown" : null;
    blanked.add(fact);
    needsPerson ||=
      NEEDED_TO_PUBLISH.includes(fact) ||
      // A low-cost listing has to show its price.
      (/^cost\.(tuitionUsd|perCreditUsd)$/.test(fact) &&
        (record.cost as Json).type === "low_cost");
    // It was open because of this date, so now we don't know.
    if (key === "applicationOpens" && parent.status === "open") parent.status = "unknown";
  }

  const failedFacts = new Set(result.failed.map(({ fact }) => fact));
  const isBad = (source: Json) =>
    result.badSources.some(
      (bad) =>
        bad.sourceType !== "provider_confirmation" &&
        bad.url === source.url &&
        bad.excerpt === (source.excerpt ?? null) &&
        bad.apiRecordId === (source.apiRecordId ?? null),
    );
  record.sources = (record.sources as Json[]).flatMap((source) => {
    const supports = (source.supports as string[]).filter(
      (fact) => !blanked.has(fact) && (!isBad(source) || failedFacts.has(fact)),
    );
    return supports.length > 0 ? [{ ...source, supports }] : [];
  });

  if (result.failed.length > 0 && "providerSlug" in record) {
    if (needsPerson && (record.status === "published" || record.status === "closed")) {
      record.status = "draft";
    }
    const note = `${today}: couldn't confirm ${result.failed.map(({ fact }) => fact).join(", ")}.`;
    record.verificationNotes = [record.verificationNotes, note].filter(Boolean).join(" ");
  }

  const sources = record.sources as Json[];
  const stillFailing = [...failedFacts].some((fact) => !blanked.has(fact));
  if (result.unchecked.length === 0 && !stillFailing && sources.length > 0) {
    record.lastVerified = today;
    for (const source of sources) {
      if (source.sourceType === "webpage") source.retrievedAt = today;
    }
  }
  return record;
}
