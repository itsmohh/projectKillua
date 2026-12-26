// Next.js inlines NEXT_PUBLIC_ variables only when they are referenced by their
// full name, so these can't be looked up dynamically.
export function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !publishableKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Copy .env.example to .env.local and fill in both values.",
    );
  }

  // NEXT_PUBLIC_ values are sent to the browser, and secret keys bypass RLS.
  if (publishableKey.startsWith("sb_secret_")) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is set to a secret key. Use the publishable key, and rotate the secret key if it was ever deployed.",
    );
  }

  return { url, publishableKey };
}
