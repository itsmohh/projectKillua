import { chromium, type Page, type Request } from "playwright-core";

/** Where the Apptegy school website system keeps its code. */
const APPTEGY = ["cmsv2-static-cdn-prod.apptegy.net", "cmsv2-shared-assets.apptegy.net"];

/**
 * Sites whose pages are empty until their JavaScript runs, and the other hosts
 * that code comes from. Only these open in a browser, because it's slower and
 * asks for more files. Hosts that aren't listed, like trackers, are never asked.
 */
export const BROWSER_SITES = new Map([
  ["www.essextech.org", APPTEGY],
  ["www.mcvsd.org", APPTEGY],
  ["www.pctvs.org", APPTEGY],
]);

/** Our cloud environment has Chromium here. Set CHROMIUM_PATH anywhere else. */
export const CHROMIUM = process.env.CHROMIUM_PATH ?? "/opt/pw-browsers/chromium";
const TIMEOUT_MS = 180_000;
/** A page is finished once its text has stayed the same this long. */
const SETTLE_MS = 6_000;
/** Files for pages someone might open next. */
const PREFETCH = /<link\b[^>]*\brel=["']?(dns-)?(prefetch|preconnect|prerender)\b[^>]*>/gi;

export type Asset = { type: string; body: Uint8Array };
/** Gets one file by the crawler's rules, or fails if they don't allow it. */
export type GetAsset = (address: string) => Promise<Asset>;
export type Render = (html: string, url: string, getAsset: GetAsset) => Promise<string>;

/**
 * The page's HTML after its JavaScript has run. The browser can't reach the
 * internet by itself: we hand it the page, and everything else it asks for goes
 * through `getAsset`, so robots.txt, the wait between requests and our
 * User-Agent apply to all of it. It never sends anything, only reads.
 */
export const renderPage: Render = async (html, url, getAsset) => {
  const { host } = new URL(url);
  const hosts = [host, ...(BROWSER_SITES.get(host) ?? [])];
  const browser = await chromium.launch({
    executablePath: CHROMIUM,
    // Nothing listens here, so a request we didn't catch goes nowhere.
    proxy: { server: "http://127.0.0.1:9", bypass: "<-loopback>" },
  });
  try {
    const context = await browser.newContext({ serviceWorkers: "block" });
    const page = await context.newPage();
    let opened = false;
    await page.routeWebSocket(/.*/, (socket) => socket.close());
    await page.route("**/*", async (route) => {
      const request = route.request();
      if (!opened && request.isNavigationRequest() && request.frame() === page.mainFrame()) {
        opened = true;
        return route.fulfill({ contentType: "text/html; charset=utf-8", body: html.replace(PREFETCH, "") });
      }
      // Some sites stop working if a style is missing, so they get a blank one.
      if (isStyle(request)) return route.fulfill({ contentType: "text/css", body: "" });
      if (request.method() !== "GET" || !isNeeded(request) || !hosts.includes(new URL(request.url()).host)) return route.abort();
      try {
        const { type, body } = await getAsset(request.url());
        await route.fulfill({
          contentType: type,
          body: Buffer.from(body),
          headers: { "access-control-allow-origin": "*" },
        });
      } catch {
        // Not allowed or not there. The page shows what it can without it.
        await route.abort().catch(() => {});
      }
    });
    await page.goto(url, { waitUntil: "networkidle", timeout: TIMEOUT_MS });
    await settle(page);
    return await page.content();
  } finally {
    await browser.close();
  }
};

/** Some sites wait a few seconds for a tracker to fail before they show anything. */
async function settle(page: Page) {
  let last = "";
  let since = Date.now();
  const deadline = since + TIMEOUT_MS;
  while (Date.now() - since < SETTLE_MS && Date.now() < deadline) {
    await page.waitForTimeout(500);
    const text = await page.evaluate(() => document.body.innerText);
    if (text !== last) [last, since] = [text, Date.now()];
  }
}

/** Scripts and the data they load. No pictures, fonts, videos or frames. */
function isNeeded(request: Request) {
  const type = request.resourceType();
  // A script a page asks for early counts as "other".
  return ["script", "xhr", "fetch"].includes(type) || (type === "other" && hasEnding(request, ".js"));
}

const isStyle = (request: Request) =>
  request.resourceType() === "stylesheet" || hasEnding(request, ".css");

const hasEnding = (request: Request, ending: string) =>
  new URL(request.url()).pathname.endsWith(ending);
