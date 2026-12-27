/**
 * The public contact address, or null when it's missing or isn't one email
 * address. Set in Vercel, not here, because this repo is public.
 */
export function readContactEmail(value: string | undefined): string | null {
  const email = value?.trim() ?? "";
  return /^[^\s@<>?&"']+@[^\s@<>?&"']+\.[a-z]{2,}$/i.test(email) ? email : null;
}

// Next.js fills this in when the site is built, so a change needs a new build.
export const CONTACT_EMAIL = readContactEmail(process.env.NEXT_PUBLIC_CONTACT_EMAIL);
