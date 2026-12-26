# projectKillua

Coming soon. Built with [Next.js](https://nextjs.org) (App Router), TypeScript and Tailwind CSS.

## Prerequisites

- Node.js 22.13 or newer (with [nvm](https://github.com/nvm-sh/nvm), run `nvm install` in the repo to get Node 22)
- npm
- A [Supabase](https://supabase.com) project

## Setup

```bash
git clone https://github.com/itsmohh/projectKillua.git
cd projectKillua
npm install
cp .env.example .env.local
```

Fill in `.env.local` with the values from your Supabase project's API settings:

- `NEXT_PUBLIC_SUPABASE_URL`: the project URL
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: the publishable key (starts with `sb_publishable_`)

Then start the app and open [http://localhost:3000](http://localhost:3000):

```bash
npm run dev
```

## Scripts

| Command         | What it does                                      |
| --------------- | ------------------------------------------------- |
| `npm run dev`   | Start the development server                      |
| `npm run build` | Create a production build                         |
| `npm start`     | Serve the production build (run the build first)  |
| `npm run lint`  | Run ESLint                                        |
| `npm run test`  | Run the tests                                     |
| `npm run validate:data` | Check every listing file for mistakes     |

GitHub runs `validate:data`, `test`, `lint` and `build` on every pull request.

## Supabase

- In Client Components, use `createClient()` from `@/lib/supabase/client`.
- In Server Components, Server Actions and Route Handlers, use `await createClient()` from `@/lib/supabase/server`. In a Server Component, render it inside `<Suspense>`, because it reads cookies.

Rules:

- Never use a Supabase secret key (`sb_secret_...` or the legacy `service_role` key) in browser code or in any `NEXT_PUBLIC_` variable. Secret keys bypass Row Level Security.
- Every table must have Row Level Security turned on, in the same migration that creates it. See [supabase/README.md](supabase/README.md).

## Deployment

The app deploys to Vercel from this repo. The Vercel project is **projectskillua** (note the extra "s"). Both Supabase variables are set there.

## Project structure

- `app/page.tsx`: home page
- `app/layout.tsx`: root layout, fonts and page metadata
- `app/globals.css`: Tailwind import and theme colors
- `data/`: listings as JSON files (`data/_examples/` holds fake ones for testing, never shown as real listings)
- `docs/BUILD_PLAN.md`: product and technical plan
- `lib/data/`: listing schemas, checks, and `repository.ts`, the only way pages read listings
- `lib/supabase/`: Supabase browser and server clients
- `supabase/`: Supabase CLI config and database migrations
