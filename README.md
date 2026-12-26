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
| `npm run validate:data` | Check every listing file for mistakes (out-of-date listings only warn) |
| `npm run health` | For updater runs: the same checks, but out-of-date listings are errors |

GitHub runs `validate:data`, `test`, `lint` and `build` on every pull request.

## Supabase

- In Client Components, use `createClient()` from `@/lib/supabase/client`.
- In Server Components, Server Actions and Route Handlers, use `await createClient()` from `@/lib/supabase/server`. In a Server Component, render it inside `<Suspense>`, because it reads cookies.

Rules:

- Never use a Supabase secret key (`sb_secret_...` or a legacy `service_role` key) anywhere in this project. Secret keys bypass Row Level Security.
- Every table must have Row Level Security turned on, in the same migration that creates it. See [supabase/README.md](supabase/README.md).

## Deployment

The app deploys to Vercel from this repo. The Vercel project is **projectskillua** (note the extra "s"). Both Supabase variables are set there.

### Daily rebuild

The site works out whether each listing is open or closed when it's built, so `.github/workflows/daily-rebuild.yml` rebuilds it just after midnight New Jersey time. One-time setup:

1. In Vercel, open **projectskillua** → **Settings** → **Git** → **Deploy Hooks**. Name the hook `daily-rebuild`, set the branch to `main`, create it, and copy the URL.
2. In this GitHub repo, open **Settings** → **Secrets and variables** → **Actions** → **New repository secret**. Name it `VERCEL_DEPLOY_HOOK_URL`, paste the URL, and click **Add secret**.
3. To test it, open **Actions** → **Daily rebuild** → **Run workflow**, then check that a new deployment appears in Vercel.

Treat the URL like a password: anyone who has it can trigger a deployment. GitHub turns off scheduled workflows in public repos after 60 days with no repo activity; if that happens, turn it back on from the **Actions** tab.

## Project structure

- `app/page.tsx`: home page
- `app/(listings)/`: the program list (`/explore`) and program pages (`/programs/[slug]`)
- `app/layout.tsx`: root layout, fonts and page metadata
- `app/globals.css`: Tailwind import and theme colors
- `components/`: shared page parts
- `data/`: listings as JSON files (`data/_examples/` holds fake ones for testing. Local dev and Vercel previews show them, with a warning banner, until the first real program is added. The live site never does.)
- `docs/BUILD_PLAN.md`: product and technical plan
- `lib/data/`: listing schemas, checks, and `repository.ts`, the only way pages read listings
- `lib/supabase/`: Supabase browser and server clients
- `supabase/`: Supabase CLI config and database migrations
