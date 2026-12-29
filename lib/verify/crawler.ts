import { setTimeout as sleep } from "node:timers/promises";
import { CRAWLER_NAME, CRAWLER_PAGE } from "../site";
import { BROWSER_SITES, renderPage, type Asset, type Render } from "./browser";
import { readPage, readPdf, type Page } from "./page";
import { isAllowed, parseRobots, type Robots } from "./robots";

export const CRAWLER_USER_AGENT = `${CRAWLER_NAME}/1.0 (+${CRAWLER_PAGE})`;

const MIN_DELAY_MS = 1000;
const MAX_CRAWL_DELAY_S = 60;
const MAX_REDIRECTS = 5;
/** Each one is a whole browser, so more would slow the computer down. */
const MAX_BROWSERS = 3;
const MAX_BYTES = 5_000_000;
/** One script can hold a whole site's code. */
const MAX_ASSET_BYTES = 25_000_000;

/** What a site gives us to ask later whether a page has changed. */
export type Validators = { etag: string | null; lastModified: string | null };

export type PageResult =
  | { ok: true; page: Page; validators: Validators }
  /**
   * `gone` means the page can't be used as a source. Otherwise it's a problem
   * that may pass, like a timeout, so it says nothing about the facts.
   */
  | {
      ok: false;
      gone: boolean;
      reason: string;
      /** The site's HTTP answer, if that was the problem. 304 means unchanged. */
      status: number | null;
    };

type Options = {
  fetch?: typeof globalThis.fetch;
  wait?: (ms: number) => Promise<unknown>;
  now?: () => number;
  /** What we saved last time, to ask a site only for pages that changed. */
  known?: (address: string) => Validators | undefined;
  /** Runs a page's JavaScript, for the sites that need it. */
  render?: Render;
};

class CrawlError extends Error {
  constructor(
    message: string,
    readonly gone: boolean,
    readonly status: number | null = null,
  ) {
    super(message);
  }
}

/**
 * Fetches provider pages politely: it obeys robots.txt, leaves at least a
 * second between requests to a site, and reads each page once per run.
 */
export function createCrawler({
  fetch = globalThis.fetch,
  wait = sleep,
  now = Date.now,
  known = () => undefined,
  render = renderPage,
}: Options = {}) {
  const robots = new Map<string, Promise<Robots>>();
  const pages = new Map<string, Promise<PageResult>>();
  /** Scripts are the same on every page of a site, so we ask for each one once. */
  const assets = new Map<string, Promise<Asset>>();
  /** When each site may next be asked for something. */
  const nextTurn = new Map<string, number>();
  let browsers = 0;
  const waiting: (() => void)[] = [];
  let introduced: Promise<void> | null = null;

  async function request(url: URL, delay = MIN_DELAY_MS, saved?: Validators) {
    const turn = Math.max(now(), nextTurn.get(url.host) ?? 0);
    nextTurn.set(url.host, turn + delay);
    if (turn > now()) await wait(turn - now());
    try {
      return await fetch(url, {
        headers: {
          "User-Agent": CRAWLER_USER_AGENT,
          ...(saved?.etag && { "If-None-Match": saved.etag }),
          ...(saved?.lastModified && { "If-Modified-Since": saved.lastModified }),
        },
        redirect: "manual",
        signal: AbortSignal.timeout(30_000),
      });
    } catch (error) {
      const { message, cause } = error as Error;
      const detail = cause instanceof Error ? ` (${cause.message})` : "";
      throw new CrawlError(`couldn't connect: ${message}${detail}`, false);
    }
  }

  /** Our User-Agent points to this page, so it has to exist first. */
  async function introduce() {
    const response = await request(new URL(CRAWLER_PAGE));
    const html = response.ok ? await response.text() : "";
    if (!html.includes(CRAWLER_NAME)) {
      throw new Error(
        `${CRAWLER_PAGE} has to be live and explain our crawler before we visit other sites (HTTP ${response.status})`,
      );
    }
  }

  async function loadRobots(origin: string): Promise<Robots> {
    let url = new URL("/robots.txt", origin);
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const response = await request(url);
      const next = redirectTarget(response, url);
      if (next) {
        url = next;
        continue;
      }
      if (response.ok) return parseRobots(await response.text(), CRAWLER_NAME);
      // No robots.txt means no rules. A server error means we can't know them.
      if (response.status < 500 && response.status !== 429) {
        return { rules: [], crawlDelay: 0 };
      }
      break;
    }
    throw new CrawlError("couldn't read the site's robots.txt", false);
  }

  /** Asks for an address if robots.txt allows it, and follows redirects by the same rule. */
  async function visit(address: string, saved?: Validators) {
    let url = new URL(address);
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const { origin } = url;
      if (!robots.has(origin)) robots.set(origin, loadRobots(origin));
      const rules = await robots.get(origin)!;
      if (!isAllowed(rules, url)) {
        throw new CrawlError("the site's robots.txt doesn't allow it", true);
      }

      const delay = Math.min(rules.crawlDelay, MAX_CRAWL_DELAY_S) * 1000;
      const response = await request(url, Math.max(MIN_DELAY_MS, delay), saved);
      const next = redirectTarget(response, url);
      if (next) {
        url = next;
        continue;
      }
      if (!response.ok) {
        const gone = response.status === 404 || response.status === 410;
        throw new CrawlError(`the page answered HTTP ${response.status}`, gone, response.status);
      }
      return { url, response, type: response.headers.get("content-type") ?? "" };
    }
    throw new CrawlError("too many redirects", true);
  }

  /** Runs a page's JavaScript once one of the browsers is free. */
  async function open(html: string, url: string) {
    if (browsers >= MAX_BROWSERS) await new Promise<void>((resolve) => waiting.push(resolve));
    else browsers++;
    try {
      return await render(html, url, getAsset);
    } catch (error) {
      const [reason] = (error as Error).message.split("\n");
      throw new CrawlError(`the browser couldn't open it: ${reason}`, false);
    } finally {
      const next = waiting.shift();
      if (next) next();
      else browsers--;
    }
  }

  function getAsset(address: string) {
    let asset = assets.get(address);
    if (!asset) {
      asset = visit(address).then(async ({ response, type }) => ({ type, body: await readBytes(response, MAX_ASSET_BYTES) }));
      assets.set(address, asset);
    }
    return asset;
  }

  async function load(address: string): Promise<PageResult> {
    // A page that JavaScript fills in can change while its HTML stays the same.
    const needsBrowser = (url: URL) => BROWSER_SITES.has(url.host);
    const saved = needsBrowser(new URL(address)) ? undefined : known(address);
    const { url, response, type } = await visit(address, saved);
    const isPdf = /^application\/pdf\b/i.test(type);
    if (!isPdf && !/^(text\/html|application\/xhtml\+xml|text\/plain)\b/i.test(type)) {
      throw new CrawlError(`it isn't a web page (${type || "unknown type"})`, true);
    }
    const bytes = await readBytes(response);
    if (isPdf) {
      return { ok: true, page: await openPdf(bytes, url.href), validators: validatorsOf(response) };
    }
    const html = decodeBytes(bytes, type);
    if (!needsBrowser(url)) {
      return { ok: true, page: readPage(html, url.href), validators: validatorsOf(response) };
    }
    return {
      ok: true,
      page: readPage(await open(html, url.href), url.href),
      validators: { etag: null, lastModified: null },
    };
  }

  return async function getPage(address: string): Promise<PageResult> {
    await (introduced ??= introduce());
    const url = new URL(address);
    url.hash = "";
    let result = pages.get(url.href);
    if (!result) {
      result = load(url.href).catch((error: Error) => ({
        ok: false,
        gone: error instanceof CrawlError && error.gone,
        reason: error.message,
        status: error instanceof CrawlError ? error.status : null,
      }));
      pages.set(url.href, result);
    }
    return result;
  };
}

export type GetPage = ReturnType<typeof createCrawler>;

const validatorsOf = ({ headers }: Response): Validators => ({
  etag: headers.get("etag"),
  lastModified: headers.get("last-modified"),
});

async function readBytes(response: Response, limit = MAX_BYTES) {
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.length > limit) throw new CrawlError("the page is too big", true);
  return bytes;
}

async function openPdf(bytes: Uint8Array, url: string) {
  const page = await readPdf(bytes, url).catch(() => null);
  if (!page) throw new CrawlError("the PDF is damaged or locked", true);
  // Some PDFs are only pictures of pages.
  if (!page.text) throw new CrawlError("the PDF has no text we can read", true);
  return page;
}

function redirectTarget(response: Response, from: URL) {
  if (response.status < 300 || response.status >= 400) return null;
  const location = response.headers.get("location");
  if (!location || !URL.canParse(location, from)) return null;
  const target = new URL(location, from);
  if (!/^https?:$/.test(target.protocol)) return null;
  return target;
}

function decodeBytes(bytes: Uint8Array, contentType: string) {
  const charset =
    contentType.match(/charset=["']?([\w-]+)/i)?.[1] ??
    new TextDecoder("latin1")
      .decode(bytes.subarray(0, 2048))
      .match(/<meta[^>]+charset=["']?([\w-]+)/i)?.[1];
  try {
    return new TextDecoder(charset ?? "utf-8").decode(bytes);
  } catch {
    return new TextDecoder().decode(bytes);
  }
}
