// The numbers behind our listing rules, kept in one place.

/** A listing checked this recently counts as fresh. */
export const FRESH_DAYS = 30;
/** After this many days, the badge warns that details may have changed. */
export const STALE_DAYS = 60;

/** The most a "low cost" program can cost. See the listing rules in CLAUDE.md. */
export const LOW_COST_MAX_USD = 500;
export const TYPICAL_COURSE_CREDITS = 3;

/** How long a program's written answer counts before we ask again. */
export const CONFIRMATION_MONTHS = 6;

/** Summer programs post their details December to March, so we look harder then. */
export const isBusySeason = (date: string) => ["12", "01", "02", "03"].includes(date.slice(5, 7));
/** Employers and cities post their summer jobs January to April. */
export const isJobsSeason = (date: string) => ["01", "02", "03", "04"].includes(date.slice(5, 7));
/**
 * The state names its summer job grant winners by April 1, and they take
 * applications after that. Some only take them for two days.
 */
export const isStateJobsSeason = (date: string) => ["04", "05"].includes(date.slice(5, 7));
/** The most new listings the updater may add in one day. */
export const newListingsPerDay = (date: string) => (isBusySeason(date) ? 15 : 5);
