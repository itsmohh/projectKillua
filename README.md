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

Optional:

- `NEXT_PUBLIC_CONTACT_EMAIL`: the contact address shown on `/privacy` and `/crawler`. Everyone can see it, so use one made for the project. After changing it in Vercel, redeploy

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
| `npm run ingest:bls` | Get the latest New Jersey wages from BLS (they update once a year) |
| `npm run ingest:training-providers` | Find New Jersey trade programs in the US Department of Labor's full file |
| `npm run ingest:scorecard` | Find New Jersey trade programs in College Scorecard (needs a key) |
| `npm run ingest:universe` | Refresh the coverage lists that come as federal downloads (needs the same key) |
| `npm run coverage` | How much of New Jersey we cover, and the status of every place on the lists |
| `npm run watch` | Read the program pages on the watchlist that are due, and print what's new on them. `-- --done <address>` marks a page as looked into |
| `npm run leads` | List the programs those two and the watchlist found that we haven't listed yet, and how many to add today |
| `npm run leads -- --counts` | Count the leads in each field, including fields on hold |
| `npm run page -- <address>` | Print a provider's web page the way the verifier reads it |
| `npm run verify` | Check every listing against its sources. Add slugs to check only those, and `--write` to blank what fails. `-- --reference` checks the license rules on the trade pages and the aid on `/paying-for-it` |
| `npm run schedule` | Check the listings that are due. Unchanged ones get today's date, and the rest are listed to read again. Add `-- --dry-run` to save nothing |
| `npm run health` | The data health report for updater runs. Out-of-date listings are errors here |
| `npm run review` | For the reviewer: shows each new listing's facts without where they came from. `-- --check` and `-- --commit` finish the job |
| `npm run publishable` | Whether a commit holds only new listings that may go live without the owner. GitHub runs it |
| `npm run digest` | Preview the Monday digest. GitHub posts the real one |
| `npm run changes` | Sort your changes into routine ones and ones that need review. Add `-- --commit` to save each as its own branch |

The `ingest` commands need access to `download.bls.gov`, `www.trainingproviderresults.gov`, `nces.ed.gov` and `api.data.gov`. `ingest:universe` also needs `www.apprenticeship.gov`. `ingest:scorecard` and `ingest:universe` read their key from the environment variable `DATA_GOV_API_KEY`.

In a Claude cloud session, put `NODE_USE_ENV_PROXY=1` before an `ingest`, `schedule`, `watch`, `verify` or `page` command, because Node ignores the proxy there otherwise. The real api.data.gov key is saved as a network secret and added to each request, so use a placeholder: `DATA_GOV_API_KEY=proxy-injected`.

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

### Listing updates

A Claude scheduled task re-checks the listings every day. Its routine pull request merges by itself once the checks pass. New listings go live by themselves only if every source is official, every fact is verified again, and a second scheduled task that reviews them agrees. Everything else waits for one review pull request a week. Every Monday, `.github/workflows/digest.yml` posts an issue with what went live and five listings to spot-check. Setup and instructions are in [docs/UPDATER.md](docs/UPDATER.md).

### Weekly data refresh

Every Monday, `.github/workflows/ingest.yml` pulls the official data again: BLS wages, TrainingProviderResults.gov and College Scorecard. If anything changed, it opens a "Dataset refresh" pull request that lists new programs to look into. It never changes a listing.

One-time setup:

1. In **Settings** → **Secrets and variables** → **Actions**, add the api.data.gov key as `DATA_GOV_API_KEY`.
2. In **Settings** → **Actions** → **General**, under **Workflow permissions**, turn on **Allow GitHub Actions to create and approve pull requests**, then click **Save**.
3. To test it, open **Actions** → **Weekly data refresh** → **Run workflow**.

If a source is down, its old data stays, the others still update, and the run is marked as failed so you hear about it. GitHub waits for you to click **Approve workflows to run** before it checks these pull requests, so the refresh runs the same checks before it opens one. This pull request never merges by itself: click that button, wait for the checks, then merge it.

## Analytics

We use Vercel Web Analytics, without cookies. We send only the page path. Vercel adds the visitor's rough location, browser and device.

All of it goes through `lib/analytics.ts`, which removes query parameters and the page a visitor came from. Don't use Vercel's own `<Analytics />` component, because it also reads query parameters.

"How to apply" clicks go to our own `apply_clicks` table through `app/apply-click/`, with only the program, its type and the date. To see the weekly numbers, use the query in [supabase/README.md](supabase/README.md#counting-how-to-apply-clicks).

No visits are recorded until Web Analytics is turned on in the Vercel dashboard. Until then, and when you run the site locally, the browser console says the script failed to load.

## Design

Colors, fonts, corners and shadows are set in `app/globals.css`, and shared pieces like buttons, chips, tags and cards are in `components/ui/`. Each path's color and icon is in `components/ui/paths.ts`. Keep pages calm: outside the home page's tiles, use a path's color only for one small icon or tag on a card, and leave the rest neutral. `npm run test` fails if a text color gets too hard to read.

To rename the site, change `SITE_NAME` in `lib/site.ts`. To replace the logo, edit `components/ui/logo.tsx`. The browser icon is `lib/icon.tsx`.

## Project structure

- `app/page.tsx`: home page
- `app/(listings)/`: the program list (`/explore`) and program pages (`/programs/[slug]`)
- `app/(listings)/report/`: the "Report a mistake" form. It saves to Supabase from the server
- `app/search-index.json/`: the program data `/explore` searches in the browser, generated by each build
- `app/apply-click/`: counts "How to apply" clicks
- `app/layout.tsx`: root layout, fonts and page metadata
- `app/globals.css`: Tailwind import and theme colors
- `components/`: shared page parts
- `data/`: listings as JSON files (`data/_examples/` holds fake ones for testing. Local dev and Vercel previews show them, with a warning banner, until the first real program is added. The live site never does.)
- `data/candidates/`: programs the ingest scripts found that might be worth listing. Never shown on the site. `decisions.json` holds what a person ruled out
- `data/reference/`: the trades we cover, with official job and school program codes (`onHold` means we only collect leads for it), and New Jersey wages from BLS
- `data/reviews/`: the second reading of each new listing that went live without the owner, with its own sources. Never shown on the site
- `data/universe/`: the coverage map. Every place on official New Jersey lists that could have a program for us, and what we found when we checked (`checks.json`). `watchlist.json` has the pages we read again to find new programs. Never shown on the site
- `docs/BUILD_PLAN.md`: product and technical plan
- `docs/ENRICH.md`: how to turn a lead into a listing
- `lib/data/`: listing schemas, checks, and `repository.ts`, the only way pages read listings
- `lib/ingest/` and `scripts/ingest/`: scripts that pull official data
- `lib/verify/`: the polite web crawler and the checks behind `npm run verify`
- `lib/search.ts`: how search, filters and page numbers work
- `lib/supabase/`: Supabase browser and server clients
- `supabase/`: Supabase CLI config and database migrations
