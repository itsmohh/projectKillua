export const SITE_URL = "https://projectskillua.vercel.app";

/** The page our crawler points website owners to. */
export const CRAWLER_PAGE = `${SITE_URL}/how-we-verify`;

/** The name website owners can use in robots.txt. */
export const CRAWLER_NAME = "nj-program-listings-bot";

/**
 * Shown on /privacy. This repo and the site are public, so use an address made
 * for the project, never a personal one. Null until the owner picks one.
 */
export const CONTACT_EMAIL: string | null = null;
