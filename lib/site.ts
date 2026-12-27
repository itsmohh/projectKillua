/** To rename the site, change this line. Everything visitors see uses it. */
export const SITE_NAME = "projectKillua";

/** The letter in the logo and icon: the name's first capital, or first letter. */
export const LOGO_LETTER = SITE_NAME.match(/[A-Z]/)?.[0] ?? SITE_NAME[0].toUpperCase();

export const SITE_URL = "https://projectskillua.vercel.app";

/** For pictures, which can't read app/globals.css. lib/theme.test.ts compares them. */
export const BRAND = { accent: "#0b5c47", onAccent: "#ffffff" };

/** The page our crawler points website owners to. */
export const CRAWLER_PAGE = `${SITE_URL}/crawler`;

/** The name website owners can use in robots.txt. */
export const CRAWLER_NAME = "nj-program-listings-bot";
