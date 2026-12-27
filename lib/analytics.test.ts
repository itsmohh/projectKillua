import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import nextConfig from "../next.config";
import { hideReferrer, pathOnly, recordApplyClick, recordPageView, startAnalytics } from "./analytics";

const SITE = "https://projectskillua.vercel.app";

describe("pathOnly", () => {
  it.each(["pageview", "event"] as const)("removes query parameters from a %s", (type) => {
    expect(pathOnly({ type, url: `${SITE}/explore?age=16&q=welding#top` })).toEqual({
      type,
      url: `${SITE}/explore`,
    });
  });

  it("removes an address hidden in a parameter", () => {
    expect(pathOnly({ type: "pageview", url: `${SITE}/report?program=x&from=/explore?age=16` }).url).toBe(
      `${SITE}/report`,
    );
  });
});

describe("what we give Vercel's script", () => {
  // The script reads this queue once it has loaded.
  const queue = () => (window as unknown as { vaq: [string, Record<string, unknown>][] }).vaq;
  const script = { dataset: {} as Record<string, string>, src: "" };

  beforeEach(() => {
    script.dataset = {};
    vi.stubGlobal("window", { location: { href: `${SITE}/explore?age=16` } });
    vi.stubGlobal("document", {
      referrer: `${SITE}/explore?age=16`,
      head: { querySelector: () => null, appendChild: () => {} },
      createElement: () => script,
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("cleans every event and turns off the script's own page tracking", () => {
    startAnalytics();
    expect(queue()).toContainEqual(["beforeSend", pathOnly]);
    expect(script.dataset.disableAutoTrack).toBe("1");
  });

  it("hides the page the visitor came from", () => {
    startAnalytics();
    expect(document.referrer).toBe("");
    // Safe to run twice.
    expect(() => hideReferrer(document)).not.toThrow();
  });

  it("sends only a path or a program type", () => {
    startAnalytics();
    recordPageView("/explore");
    recordApplyClick("trade_school");
    recordApplyClick(null);
    expect(queue().slice(1)).toEqual([
      ["pageview", { route: "/explore", path: "/explore" }],
      ["event", { name: "How to apply", data: { category: "trade_school" }, options: undefined }],
      ["event", { name: "How to apply", data: { category: "unknown" }, options: undefined }],
    ]);
  });
});

it("tells browsers not to pass along the full address", async () => {
  expect(await nextConfig.headers!()).toContainEqual({
    source: "/:path*",
    headers: [{ key: "Referrer-Policy", value: "strict-origin" }],
  });
});

it("uses Vercel's package only through lib/analytics.ts", () => {
  const root = path.join(__dirname, "..");
  const users = ["app", "components", "lib"].flatMap((folder) =>
    readdirSync(path.join(root, folder), { recursive: true, encoding: "utf8" })
      .filter((name) => /\.tsx?$/.test(name) && !name.endsWith(".test.ts"))
      .map((name) => path.join(folder, name))
      .filter((name) => readFileSync(path.join(root, name), "utf8").includes('"@vercel/analytics')),
  );
  expect(users).toEqual([path.join("lib", "analytics.ts")]);
});
