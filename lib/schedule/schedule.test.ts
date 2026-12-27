import { describe, expect, it } from "vitest";
import { addDays } from "../data/dates";
import { programSchema, type Program } from "../data/schema";
import type { PageResult } from "../verify/crawler";
import { readPage } from "../verify/page";
import { MAX_DEEP_CHECKS, byPriority, runSchedule } from "./run";
import type { State } from "./state";
import { nextCheck, tierOf } from "./tiers";

const TODAY = "2027-03-01";
const PAGE = "https://school.example/welding";
const APPLY = "https://school.example/apply";
const QUOTE = "Learn welding at Example School";

const offering = (fields = {}) => ({ id: "fall-2027", term: "Fall 2027", status: "unknown", ...fields });

function program(slug = "welding", fields = {}): Program {
  return programSchema.parse({
    slug,
    status: "published",
    sponsored: false,
    title: "Welding",
    providerSlug: "example",
    location: {},
    eligibility: {},
    cost: {},
    howToApply: { url: APPLY },
    sources: [
      { url: PAGE, sourceType: "webpage", retrievedAt: "2027-02-01", supports: ["title"], excerpt: QUOTE },
    ],
    lastVerified: "2027-02-01",
    ...fields,
  });
}

const empty = (): State => ({
  pages: {},
  schedule: { lastRun: null, queue: [], facts: {} },
  forced: [],
});

const page = (text: string): PageResult => ({
  ok: true,
  page: readPage(`<p>${text}</p>`, PAGE),
  validators: { etag: null, lastModified: null },
});
const failed = (status: number | null): PageResult => ({
  ok: false,
  gone: status === 404,
  reason: `the page answered HTTP ${status}`,
  status,
});

function go(
  programs: Program[],
  { state = empty(), today = TODAY, pages = {} as Record<string, PageResult> } = {},
) {
  const asked: string[] = [];
  const site: Record<string, PageResult> = { [PAGE]: page(QUOTE), [APPLY]: page("Apply"), ...pages };
  return runSchedule({
    programs,
    providers: [],
    state,
    today,
    candidates: [],
    getPage: async (url) => {
      asked.push(url);
      return site[url];
    },
  }).then((result) => ({ ...result, asked, reasons: result.queue.flatMap((item) => item.reasons) }));
}

/** What the script saves for an unchanged program. */
const saved = (p: Program, result: Awaited<ReturnType<typeof go>>, today: string): Program =>
  result.verified.has(p.slug)
    ? { ...p, lastVerified: today, freshness: result.freshness.get(p.slug)! }
    : p;

describe("tiers", () => {
  it.each([
    ["a deadline within 45 days", { applicationDeadline: "2027-04-15" }, "hot"],
    ["a later deadline", { applicationDeadline: "2027-04-16" }, "warm"],
    ["open now", { status: "open" }, "hot"],
    ["a rough deadline", { applicationDeadlineApprox: "mid-May" }, "hot"],
    ["a passed deadline", { applicationDeadline: "2027-02-28" }, "cold"],
    ["closed early", { status: "closed", applicationDeadline: "2027-04-01" }, "cold"],
  ])("%s", (_name, fields, tier) => {
    expect(tierOf(program("a", { offerings: [offering(fields)] }), TODAY, null)).toBe(tier);
  });

  it("is hot for 14 days after a change", () => {
    expect(tierOf(program(), TODAY, "2027-02-15")).toBe("hot");
    expect(tierOf(program(), TODAY, "2027-02-14")).toBe("warm");
  });

  it("checks sooner when a date comes up", () => {
    const next = (fields: object, tier: "warm" | "cold") =>
      nextCheck(program("a", { offerings: [offering(fields)] }), tier, TODAY);
    expect(next({}, "warm")).toBe("2027-03-15");
    expect(next({}, "cold")).toBe("2027-04-15");
    expect(next({ applicationOpens: "2027-03-10" }, "warm")).toBe("2027-03-10");
    expect(next({ applicationDeadline: "2027-03-05" }, "warm")).toBe("2027-03-06");
    // Last year's cycle opened on March 20, so look again then.
    expect(next({ applicationOpens: "2026-03-20" }, "cold")).toBe("2027-03-20");
  });
});

describe("runSchedule", () => {
  it("marks an unchanged program as verified and sets its next check", async () => {
    const first = await go([program()]);
    expect([...first.verified]).toEqual(["welding"]);
    expect(first.freshness.get("welding")).toEqual({ tier: "warm", nextCheckDue: "2027-03-15" });

    // Not due yet, so no site is visited.
    const before = saved(program(), first, TODAY);
    expect((await go([before], { state: first.state, today: "2027-03-14" })).asked).toEqual([]);
    expect((await go([before], { state: first.state, today: "2027-03-15" })).verified.size).toBe(1);
  });

  it("counts a page the site says is unchanged (HTTP 304)", async () => {
    const first = await go([program()]);
    const later = await go([program()], { state: first.state, pages: { [PAGE]: failed(304) } });
    expect(later.verified.size).toBe(1);
    expect(later.state.pages[PAGE].fingerprint).toBe(first.state.pages[PAGE].fingerprint);
  });

  it("queues every program that uses a changed page, even if it isn't due", async () => {
    const first = await go([program("a"), program("b")]);
    const a = { ...program("a"), freshness: null };
    const b = { ...saved(program("b"), first, TODAY), freshness: { tier: "warm" as const, nextCheckDue: "2027-03-20" } };
    const result = await go([a, b], {
      state: first.state,
      today: "2027-03-08",
      pages: { [PAGE]: page(`${QUOTE}. Applications are closed.`) },
    });
    expect(result.queue.map((item) => item.listing).sort()).toEqual(["a", "b"]);
    expect(result.verified.size).toBe(0);
  });

  it("never verifies a queued listing until someone has read it again", async () => {
    const first = await go([program()]);
    const pages = { [PAGE]: page(`${QUOTE}. Now $900.`) };
    const changed = await go([program()], { state: first.state, today: "2027-03-08", pages });
    expect(changed.queue).toHaveLength(1);

    // The page looks the same as last time, but the fix hasn't been merged.
    const unmerged = await go([program()], { state: changed.state, today: "2027-03-20", pages });
    expect(unmerged.verified.size).toBe(0);
    expect(unmerged.queue).toEqual(changed.queue);

    const merged = program("welding", { lastVerified: "2027-03-08" });
    const after = await go([merged], { state: changed.state, today: "2027-03-20", pages });
    expect(after.queue).toEqual([]);
    expect(after.verified.size).toBe(1);
  });

  it("queues missing quotes, missing pages, broken links and passed deadlines", async () => {
    expect((await go([program()], { pages: { [PAGE]: page("Something else") } })).reasons[0]).toContain("doesn't say");
    expect((await go([program()], { pages: { [PAGE]: failed(404) } })).reasons[0]).toContain("HTTP 404");
    expect((await go([program()], { pages: { [APPLY]: failed(404) } })).reasons).toEqual([
      `The apply link is broken: ${APPLY}`,
    ]);
    const past = program("a", { offerings: [offering({ applicationDeadline: "2027-02-28" })] });
    expect((await go([past])).reasons[0]).toContain("Fall 2027 deadline passed");
  });

  it("ignores an apply link we can't check", async () => {
    expect((await go([program()], { pages: { [APPLY]: failed(403) } })).verified.size).toBe(1);
  });

  it("waits when a site is down, and queues it after three tries", async () => {
    let state = empty();
    for (const [i, today] of ["2027-03-01", "2027-03-04", "2027-03-07"].entries()) {
      const result = await go([program()], { state, today, pages: { [PAGE]: failed(503) } });
      expect(result.verified.size).toBe(0);
      expect(result.unreachable).toHaveLength(1);
      expect(result.queue).toHaveLength(i === 2 ? 1 : 0);
      state = result.state;
    }
  });

  it("queues requested checks in time, and clears them once done", async () => {
    const ask = (checkBy: string | null) => ({
      ...empty(),
      forced: [{ program: "welding", checkBy, reason: "Find the deadline." }],
    });
    expect((await go([program()], { state: ask("2027-03-05") })).queue).toEqual([]);
    expect((await go([program()], { state: ask(null) })).queue).toHaveLength(1);

    const due = await go([program()], { state: ask("2027-03-04") });
    expect(due.reasons).toEqual(["Asked to re-check: Find the deadline."]);
    expect(due.state.forced).toHaveLength(1);
    const done = await go([program("welding", { lastVerified: TODAY })], { state: due.state, today: "2027-03-04" });
    expect(done.state.forced).toEqual([]);
  });

  it("keeps aid re-checks until a person removes them", async () => {
    const forced = [{ aid: "fafsa", reason: "Deadlines may change." }];
    const result = await go([program()], { state: { ...empty(), forced } });
    expect(result.state.forced).toEqual(forced);
    expect(result.queue).toEqual([]);
  });

  it("leaves drafts and archived programs alone", async () => {
    const result = await go([
      program("a", { status: "draft" }),
      program("b", { status: "archived", archivedReason: "Ended" }),
    ]);
    expect(result.asked).toEqual([]);
  });

  it("treats a program as hot after its facts change", async () => {
    const first = await go([program()]);
    const edited = program("welding", { summary: "New words" });
    const result = await go([edited], { state: first.state, today: "2027-03-08" });
    expect(result.freshness.get("welding")?.tier).toBe("hot");
  });

  it("puts the closest date first, then the oldest check", () => {
    const programs = [
      program("old", { lastVerified: "2027-01-01" }),
      program("older", { lastVerified: "2026-12-01" }),
      program("soon", { offerings: [offering({ applicationDeadline: "2027-03-20" })] }),
      program("asked"),
    ];
    const queue = programs.map((p) => ({ listing: p.slug, reasons: ["x"], since: TODAY, lastVerified: p.lastVerified }));
    const forced = [{ program: "asked", checkBy: "2027-03-03", reason: "x" }];
    const order = byPriority(queue, new Map(programs.map((p) => [p.slug, p])), forced, TODAY);
    expect(order.map((item) => item.listing)).toEqual(["asked", "soon", "older", "old"]);
    expect(MAX_DEEP_CHECKS).toBe(25);
    expect(addDays("2027-02-28", 1)).toBe("2027-03-01");
  });
});
