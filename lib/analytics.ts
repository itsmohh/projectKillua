import { inject, pageview, track, type BeforeSendEvent } from "@vercel/analytics";

// Import @vercel/analytics only here. Its Next.js component also reads query
// parameters, which we never record (see CLAUDE.md).

/** Keeps the page's address up to its path: no "?age=16", no "#cost". */
export function pathOnly<T extends BeforeSendEvent>(event: T): T {
  const { origin, pathname } = new URL(event.url);
  return { ...event, url: origin + pathname };
}

/**
 * Vercel's script also sends the page the visitor came from, and beforeSend
 * can't change that. So the script never gets to see it.
 */
export function hideReferrer(document: Document) {
  Object.defineProperty(document, "referrer", { configurable: true, get: () => "" });
}

export function startAnalytics() {
  hideReferrer(document);
  // We send page views ourselves, only when the path changes.
  inject({ beforeSend: pathOnly, disableAutoTrack: true, framework: "next" });
}

export function recordPageView(path: string) {
  pageview({ route: path, path });
}

export function recordApplyClick(category: string | null) {
  track("How to apply", { category: category ?? "unknown" });
}
