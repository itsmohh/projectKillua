import { describe, expect, it } from "vitest";
import { newListingsPerDay } from "./data/limits";
import { readUniverse } from "./data/universe";
import type { PageResult } from "./verify/crawler";
import {
  checkWatchlist,
  codesFor,
  readWatchLeads,
  readWatchlist,
  runWatch,
  type Watchlist,
  type WatchState,
} from "./watch";

const SUMMER = "https://a.example/summer";
const TRADES = "https://b.example/trades";
const watchlist: Watchlist = {
  college: { pages: [{ url: TRADES, kind: "other" }, { url: SUMMER, kind: "summer" }] },
  blocked: { pages: [], note: "Its website refuses our reader." },
};
const page = (url: string, text: string) => ({ url, text: `${text}\n${"About us. ".repeat(30)}`, links: [`${url}/apply`] });
const web = (pages: Record<string, string>) => async (url: string): Promise<PageResult> =>
  url in pages
    ? { ok: true, page: page(url, pages[url]), validators: { etag: null, lastModified: null } }
    : { ok: false, gone: false, reason: "the site is down", status: null };
const seen = (url: string, text: string, checkedOn: string): WatchState => ({
  [url]: { checkedOn, seen: codesFor(page(url, text)), changedOn: null, problem: null },
});
const both = { [SUMMER]: "Robotics Camp", [TRADES]: "Welding" };
const upToDate = (day: string) => ({ ...seen(SUMMER, "Robotics Camp", day), ...seen(TRADES, "Welding", day) });

describe("the watchlist", () => {
  it("covers every institution, and its leads are for real ones", () => {
    const universe = readUniverse();
    expect(checkWatchlist(universe, readWatchlist(), readWatchLeads())).toEqual([]);
    const [, ...rest] = Object.entries(readWatchlist());
    expect(checkWatchlist(universe, Object.fromEntries(rest), [])).toHaveLength(1);
    expect(checkWatchlist(universe, { ...readWatchlist(), nobody: { pages: [], note: "x" } }, [])).toHaveLength(1);
  });

  it("reads new pages in full, summer first", async () => {
    const { changed, state } = await runWatch(watchlist, {}, "2027-01-15", web(both));
    const all = [[SUMMER, null], [TRADES, null]];
    expect(changed.map(({ url, added }) => [url, added])).toEqual(all);
    // They wait their turn without being downloaded again.
    const next = await runWatch(watchlist, state, "2027-01-16", web({}));
    expect(next.changed.map(({ url, added }) => [url, added])).toEqual(all);
    expect(next.checked).toBe(0);
  });

  it("points out only what's new, until someone has looked at it", async () => {
    const pages = web({ ...both, [SUMMER]: "Robotics Camp\nBiology Camp" });
    const first = await runWatch(watchlist, upToDate("2027-01-01"), "2027-01-15", pages);
    expect(first.changed).toMatchObject([{ url: SUMMER, added: ["Biology Camp"], since: "2027-01-15" }]);
    // Nobody got to it, so it comes back the next day.
    const second = await runWatch(watchlist, first.state, "2027-01-16", pages);
    expect(second.changed).toMatchObject([{ url: SUMMER, added: ["Biology Camp"], since: "2027-01-15" }]);
  });

  it("reads summer pages weekly December to March, and everything else monthly", async () => {
    const checked = async (last: string, today: string) =>
      (await runWatch(watchlist, upToDate(last), today, web(both))).checked;
    expect(await checked("2027-01-01", "2027-01-07")).toBe(0);
    expect(await checked("2027-01-01", "2027-01-08")).toBe(1);
    expect(await checked("2027-01-01", "2027-01-31")).toBe(2);
    expect(await checked("2027-06-01", "2027-06-15")).toBe(0);
    expect(await checked("2027-06-01", "2027-07-01")).toBe(2);
  });

  it("reads job pages weekly January to April, even if they're also something else", async () => {
    const jobs: Watchlist = {
      city: { pages: [{ url: SUMMER, kind: "jobs" }] },
      board: { pages: [{ url: SUMMER, kind: "other" }] },
    };
    const checked = async (last: string, today: string, list = jobs) =>
      (await runWatch(list, seen(SUMMER, "Jobs", last), today, web({ [SUMMER]: "Jobs" }))).checked;
    expect(await checked("2026-12-01", "2026-12-08")).toBe(0);
    expect(await checked("2027-01-01", "2027-01-08")).toBe(1);
    expect(await checked("2027-04-01", "2027-04-08")).toBe(1);
    expect(await checked("2027-05-01", "2027-05-08")).toBe(0);
    const both = { ...jobs, college: { pages: [{ url: SUMMER, kind: "summer" as const }] } };
    expect(await checked("2026-12-01", "2026-12-08", both)).toBe(1);
  });

  it("reads the state's summer job pages weekly January to March, then daily in April and May", async () => {
    const list: Watchlist = { board: { pages: [{ url: SUMMER, kind: "state-jobs" }] } };
    const checked = async (last: string, today: string) =>
      (await runWatch(list, seen(SUMMER, "Jobs", last), today, web({ [SUMMER]: "Jobs" }))).checked;
    expect(await checked("2027-01-01", "2027-01-07")).toBe(0);
    expect(await checked("2027-01-01", "2027-01-08")).toBe(1);
    expect(await checked("2027-04-01", "2027-04-02")).toBe(1);
    expect(await checked("2027-05-30", "2027-05-31")).toBe(1);
    expect(await checked("2027-06-01", "2027-06-15")).toBe(0);
  });

  it("puts state summer jobs first, then other paid jobs", async () => {
    const withKind = (kind: "jobs" | "state-jobs"): Watchlist => ({ ...watchlist, city: { pages: [{ url: TRADES, kind }] } });
    for (const kind of ["jobs", "state-jobs"] as const) {
      const { changed } = await runWatch(withKind(kind), {}, "2027-01-15", web(both));
      expect(changed.map(({ url }) => url)).toEqual([TRADES, SUMMER]);
    }
    const two: Watchlist = { city: { pages: [{ url: SUMMER, kind: "jobs" }] }, board: { pages: [{ url: TRADES, kind: "state-jobs" }] } };
    expect((await runWatch(two, {}, "2027-01-15", web(both))).changed.map(({ url }) => url)).toEqual([TRADES, SUMMER]);
  });

  it("tries a page that was down again, without forgetting what we saw", async () => {
    const down = await runWatch(watchlist, upToDate("2027-01-01"), "2027-01-15", web({ [TRADES]: "Welding" }));
    expect(down.unreachable).toEqual([{ url: SUMMER, reason: "the site is down" }]);
    const back = await runWatch(watchlist, down.state, "2027-01-16", web(both));
    expect(back.checked).toBe(1);
    expect(back.changed).toEqual([]);
  });

  it("doesn't call an empty page unchanged", async () => {
    const empty = async (url: string): Promise<PageResult> => ({
      ok: true,
      page: { url, text: "Menu", links: [] },
      validators: { etag: null, lastModified: null },
    });
    const { unreachable, changed } = await runWatch(watchlist, {}, "2027-01-15", empty);
    expect([unreachable.length, changed.length]).toEqual([2, 0]);
  });

  it("saves as it goes, so a run that's cut off can carry on", async () => {
    const saved: number[] = [];
    await runWatch(watchlist, {}, "2027-01-15", web(both), (state) => saved.push(Object.keys(state).length));
    expect(saved).toEqual([1, 2]);
  });

  it("saves codes, never a page's words", async () => {
    const { state } = await runWatch(watchlist, {}, "2027-01-15", web({ ...both, [SUMMER]: "Email jo@a.example" }));
    expect(JSON.stringify([state, seen(SUMMER, "Email jo@a.example", "2027-01-15")])).not.toContain("jo@");
  });

  it("allows 15 new listings a day December to March, and 5 otherwise", () => {
    const limits = ["2026-11-30", "2026-12-01", "2027-03-31", "2027-04-01"].map(newListingsPerDay);
    expect(limits).toEqual([5, 15, 15, 5]);
  });
});
