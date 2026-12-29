import { existsSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { CRAWLER_NAME, CRAWLER_PAGE } from "../site";
import { CHROMIUM, renderPage } from "./browser";
import { CRAWLER_USER_AGENT, createCrawler } from "./crawler";

const PAGE = "https://www.essextech.org/page/admissions";
const CDN = "https://cmsv2-static-cdn-prod.apptegy.net";

/** A crawler on a pretend web, and every request it made. */
function crawl(site: Record<string, { body?: string; type?: string }>, options = {}) {
  const requests: { url: string; headers: Headers }[] = [];
  const getPage = createCrawler({
    now: () => 0,
    wait: async () => {},
    fetch: async (input, init) => {
      const url = String(input);
      requests.push({ url, headers: new Headers(init?.headers) });
      const found: { body?: string; type?: string } | undefined =
        url === CRAWLER_PAGE ? { body: CRAWLER_NAME } : site[url];
      if (!found) return new Response("", { status: 404 });
      return new Response(found.body ?? "", {
        headers: { "content-type": found.type ?? "text/html" },
      });
    },
    ...options,
  });
  return { getPage, requests, urls: () => requests.map(({ url }) => url) };
}

describe("pages that need a browser", () => {
  it("gets what the page asks for by the same rules as a page", async () => {
    const refused = vi.fn();
    const { getPage, requests, urls } = crawl(
      {
        [PAGE]: { body: "<p>Loading</p>" },
        "https://www.essextech.org/page/home": { body: "<p>Loading</p>" },
        "https://www.essextech.org/robots.txt": { body: "User-agent: *\nDisallow: /api/" },
        [`${CDN}/app.js`]: { type: "text/javascript", body: "1" },
      },
      {
        render: async (_html: string, url: string, getAsset: (address: string) => Promise<unknown>) => {
          await getAsset(`${CDN}/app.js`);
          await getAsset("https://www.essextech.org/api/pages").catch(refused);
          return `<p>Apply by May 1 at ${url}</p>`;
        },
      },
    );

    const page = await getPage(PAGE);
    await getPage("https://www.essextech.org/page/home");
    expect(page.ok && page.page.text).toContain("Apply by May 1");
    expect(refused).toHaveBeenCalledTimes(2);
    expect(urls()).not.toContain("https://www.essextech.org/api/pages");
    expect(urls()).toContain(`${CDN}/robots.txt`);
    expect(urls().filter((url) => url === `${CDN}/app.js`)).toHaveLength(1);
    for (const { headers } of requests) expect(headers.get("user-agent")).toBe(CRAWLER_USER_AGENT);
  });

  it("only opens listed sites, and says so when the browser fails", async () => {
    const render = vi.fn(async () => {
      throw new Error("no browser here");
    });
    const { getPage } = crawl({ [PAGE]: {}, "https://a.example/": { body: "<p>Hello</p>" } }, { render });
    expect(await getPage("https://a.example/")).toMatchObject({ ok: true });
    expect(render).not.toHaveBeenCalled();
    // It may work next time, so it isn't a reason to doubt a listing.
    expect(await getPage(PAGE)).toMatchObject({ ok: false, gone: false });
  });

  it("opens at most three pages at a time", async () => {
    let open = 0;
    let most = 0;
    const pages = Array.from({ length: 8 }, (_, i) => `https://www.essextech.org/page/${i}`);
    const { getPage } = crawl(Object.fromEntries(pages.map((page) => [page, {}])), {
      render: async () => {
        most = Math.max(most, ++open);
        await new Promise((done) => setTimeout(done, 5));
        open--;
        return "<p>Hello</p>";
      },
    });
    await Promise.all(pages.map(getPage));
    expect(most).toBe(3);
  });
});

// Only where there's a browser to open.
describe.skipIf(!existsSync(CHROMIUM))("the browser itself", () => {
  it("runs the page's scripts, and asks for nothing but listed scripts and data", async () => {
    const asked: string[] = [];
    const html = `<link rel="prefetch" as="script" href="${CDN}/later.js">
      <img src="${CDN}/a.png"><iframe src="https://www.essextech.org/frame"></iframe>
      <script src="https://tracker.example/t.js"></script>
      <script>fetch("/form", { method: "POST", body: "x" }).catch(() => {});</script>
      <p id="text">Loading</p><script src="${CDN}/app.js"></script>`;
    const result = await renderPage(html, PAGE, async (address) => {
      asked.push(address);
      const body = 'setTimeout(() => { text.textContent = "Apply by May 1"; }, 1000)';
      return { type: "text/javascript", body: new TextEncoder().encode(body) };
    });
    expect(result).toContain("Apply by May 1");
    expect(asked).toEqual([`${CDN}/app.js`]);
  }, 60_000);
});
