# CLAUDE.md — projectKillua

Read this at the start of every session. Also follow the rules in AGENTS.md:

@AGENTS.md

The full product plan is in `docs/BUILD_PLAN.md`. Read it before starting any feature.

## What this project is

projectKillua (working name) is a discovery platform for people aged 14–21. It helps them find their next step after high school: pre-college programs, skilled trades (trade schools, pre-apprenticeships, apprenticeships, summer trade camps) and, later, teen jobs. We start with New Jersey only.

Our edge is trust. Every listing must be accurate, sourced, and recently verified, with the real cost after financial aid shown plainly.

## Who you work for

The owner is a solo, non-technical-leaning founder with limited time. They review your work through pull requests and preview links.

- Write every PR description in plain English. Start with a 2–3 line summary of what changed and what the owner should check, then the details.
- Put anything that needs the owner's decision at the top of the PR, under **Needs your decision**.
- Keep PRs small and focused: one phase step per PR.
- Never merge your own PRs. The owner merges. The only exceptions are the daily updater's routine PR and its new listings that pass every check, which GitHub merges by itself (rules 10 and 11).

## Stack and commands

- Next.js (App Router), TypeScript, Tailwind, Zod, Vitest. Deployed on Vercel (project `projectskillua`). Node >= 22.13.
- Supabase for user-created data only in v1 (error reports, later accounts). Providers and programs live in the repo as JSON files under `data/`.
- **All data reads go through `lib/data/repository.ts`.** Pages and components never read `data/` files directly, so storage can move to Postgres later without rewriting pages.
- Before opening or updating any PR, run `npm run validate:data`, `npm run test`, `npm run lint` and `npm run build` (each once it exists). All must pass.

## How we get data (efficiency rules)

1. **Structured sources first, using plain scripts:** TrainingProviderResults.gov bulk download, College Scorecard API, BLS OEWS, NJ Training Explorer/ETPL, apprenticeship.gov. Use AI reading of web pages only for fields those sources lack.
2. **Only re-check what changed.** Use the freshness scheduler (`scripts/schedule.ts`) and its cheap pass (conditional requests, hashes, link checks) before any deep re-read. Respect the per-run caps in `docs/BUILD_PLAN.md`.
3. **Mechanical verification.** Every webpage fact needs a verbatim excerpt, and `scripts/verify.ts` must confirm the excerpt is on the page. Don't treat your own reading as verification.
4. **Polite fetching:** a clear User-Agent, respect `robots.txt`, about 1 request per second per domain, and caching within a run. The headless browser for JavaScript pages (`lib/verify/browser.ts`) follows the same rules for every request, never sends anything, and asks only the hosts listed for that site.
5. Use shared codes (CIP, SOC) and `externalIds` to match and dedupe records. Don't create a duplicate provider or program.

## Listing accuracy rules (most important)

1. **Never invent facts.** Every factual field on a listing (cost, dates, ages, eligibility, pay, location, how to apply) must come from a source you actually opened or an API record you actually pulled during this session, or a written answer from the program that the owner gave you (rule 2).
2. **Record the source.** Each listing's `sources` array records the URL, the date you retrieved it, which fields it supports, and a short supporting excerpt (under 25 words).
   - **Written answers from a program** (an email) use `provider_confirmation`: the date they answered, who answered (job title and organization) and the exact sentence. Only the owner can supply one. Never write or reword the quote yourself.
   - They count as the program's own word for 6 months, then the program has to confirm again. `npm run health` fails on public listings that are past that.
   - Never commit email addresses, phone numbers of individuals or whole replies. This repo is public.
3. **Unknown means null.** If you can't confirm a field, leave it `null`. Don't guess or estimate from memory. A listing missing required fields gets `status: "draft"` and isn't published.
4. **Source priority:** official government sources and APIs (NJ Training Explorer / ETPL, apprenticeship.gov, NJ Department of Labor, College Scorecard, BLS) first, then the program's own official website or written answer, then reputable news. Never use forums, review sites or SEO directories as a source.
   - **TrainingProviderResults.gov is for discovery only.** The US Department of Labor flags New Jersey's data quality. Use it to find programs, never as the source for a published fact. Verify every published fact on the provider's own site.
   - **CareerOneStop is paused:** it isn't accepting new API registrations. Don't scrape careeronestop.org pages, because their `robots.txt` blocks it.
   - **Vocational high schools** must say who applies in one line (`eligibility.whoApplies`) and give the application deadline, or say the school doesn't post one.
   - **Summer jobs & paid internships** (`summer_job`) are named youth or student programs, and seasonal jobs whose official page takes people under 18, high school students or recent graduates. They have to be paid. No one-off job ads, and nothing that needs college credits. If the pay isn't posted, say so.
   - **"Low cost" has a limit.** `low_cost` means $500 or less for the whole program, or for one typical 3-credit course if it's priced per credit. Anything above that is `paid`. Always show the actual price. `validate:data` enforces this.
5. **When sources disagree,** use the more official one and add a note in the PR under **Needs your decision**.
6. **Dates:** if a deadline has passed, set that offering to `closed` and add the next cycle if the official site shows one. If no future offering exists, the program shows as closed. Never show a past deadline as upcoming.
   - **Never infer that applications are open.** Use `open` only if the page clearly says so now ("Applications open", "Register now") or gives an opening date that has passed. Otherwise use `unknown`, which shows as "Check the program's site for application status". Details for the next term, an apply link or rolling review aren't enough on their own.
   - **No exact deadline:** if the page only gives a rough one, put it in `applicationDeadlineApprox`, like "mid-January (exact date not posted)". Never turn it into an exact date. Add the program to `data/state/force-check.json` with a day to check it by.
7. **Removals:** never delete a program or provider file. Set `status: "archived"` with a reason.
8. **Sponsored or paid placements** must have `sponsored: true` and are always labeled on the site. Sponsorship never changes the facts shown.
9. **Yearly cycles:** add a new `offering` for a new term instead of overwriting the old dates.
10. **PR risk labels:** a change to cost, deadlines, eligibility or status, or an archived program, always goes in a `needs-review` PR. So does a new program, unless it passes rule 11. Only date refreshes, same-domain link fixes, wording changes and reference-data refreshes may go in an `auto-merge-ok` PR. A wording change counts as one only if no number, price, date, age, rule or application word changes. `lib/changes/classify.ts` decides, never your own judgment.
    - **The daily updater's `auto-merge-ok` PR merges by itself** once every required check passes (`.github/workflows/auto-merge.yml`). That's only for the branch `claude/updater-routine`. Never merge a PR yourself, turn on auto-merge for any other PR, put that label on a PR to get it merged, or loosen the check without the owner's approval in the PR.
    - **`needs-review` changes wait for one weekly PR**, which the owner merges. It opens early if a deadline less than 14 days away changes, or a program opens, closes or ends. The owner also merges every other PR.
11. **New listings may go live without the owner** only if all of this is true. `lib/publish/rules.ts` decides, never your own judgment, and GitHub runs it from `main` (`.github/workflows/auto-publish.yml`).
    - **Every source is official:** a government site, a site on our lists in `data/universe/`, or the site of a provider that's already live. Shared sites like Google Docs don't count. A hospital, utility, museum or YMCA on our lists doesn't count until the owner has approved its first listing. Cities, counties and their parks count from the start.
    - **Every fact passes `verify.ts`** again on GitHub. "Couldn't check" counts as a fail.
    - **An independent review agrees:** a separate scheduled task that hasn't seen the first reading's sources or notes finds every fact again, with its own quotes, and those pass `verify.ts` too.
    - Anything else waits for the weekly `needs-review` PR. That always includes a missing cost, a possible duplicate, a written answer, sources that disagree, and a provider that's new to us and not on an official list.
    - **This is only for new listings,** on the branch `claude/updater-publish` with the label `auto-publish`. A change to a listing we already have follows rule 10.
    - **Limits:** 15 new listings a day December–March, 5 the rest of the year.
    - **The owner spot-checks five random listings** in a digest every Monday. If two digests in a row go a week without being checked, publishing pauses until the owner checks one. Never tick, edit or close a digest.
    - **Never act as both readers.** The session that wrote a listing can't review it. Don't loosen any of this without the owner's approval in the PR.
    - The site promises: "A person reviews samples and every flagged change." Keep that true.

## Safety and privacy rules

- **Audience includes minors (14–17).** Don't collect personal information from users unless the owner has approved that feature in writing in an issue or PR. No accounts, no tracking pixels, no third-party ads, no selling or sharing data.
- The error-report form collects only the report text and the listing it's about. No name or email.
- Use only privacy-friendly, cookieless analytics (for example, Vercel Web Analytics).
- **Analytics are anonymous, aggregate page views only.** No cookies, with query strings (anything after `?` in a URL) and referrers stripped. `/explore` keeps filters there, including the user's age. Vercel may record approximate location (city), browser and device type.
- **"How to apply" clicks** go in our own `apply_clicks` table, never in Vercel. Store only the program slug, program type and date: no time of day, IP address, user agent or anything else about the visitor.
- **`/privacy` must match what the site does.** Any change to what we collect or count updates that page and its date in the same PR.
- **Supabase:** turn on Row Level Security in the same migration that creates a table (see `supabase/README.md`). Only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` may be used in browser code. Never use, request, print or commit a Supabase secret key (`sb_secret_...`). If a feature truly needs one, stop and explain why in the PR.
- Never commit `.env.local`, tokens, passwords or keys.
- Data API keys (api.data.gov) are read only from the environment variable `DATA_GOV_API_KEY`, or added to requests by the cloud environment's network secrets. Never print them in logs, PRs or code, and never add a `NEXT_PUBLIC_` prefix to them. Use them only in scripts, never in browser code.

## Writing and design rules

- Write site copy in a plain, professional tone at about an 8th-grade reading level: short sentences and no jargon, but not chatty or childish. Explain terms like "apprenticeship" the first time they appear.
- **Cards** answer the same questions in the same order: what it is, cost, who can apply, where, and by when. If we don't know, the card says so. **Rows on Explore** are four short lines at most: provider and application status, name, cost and date, place and ages. The rest is in the open program. Status ("Open now", "Opens Jan 4, 2027") sits in the same corner of every card and row.
- **One control per filter.** Don't show the same choice twice on a screen.
- **Career training is for comparing careers. Explore is for finding programs.** Links and text should keep the two apart.
- **Never show visitors how many programs we list** (owner's decision): not in total, by path or field, or for a filter or search.
- **Search words:** when students use a word our listings don't, like "mechanic", add it to `lib/search-words.ts`. Only add it if every program in that field is a fair answer.
- **Eligibility:** never hide a program because its age or school rules are unknown. List the ones that confirm a fit first, and say that others don't.
- **Look:** calm and professional. White pages, thin borders and one accent color (green). Two fonts: Inter for all text, and wide Archivo (the `headline` class) only for page titles and the big pay number on the home page. The top of the home page and the footer are light green. The site is always light, with no dark mode. No other color blocks, tilted shapes or decorative icons. Change colors, corners and the font only in `app/globals.css` and `app/layout.tsx`.
- **Career field pages show programs first.** Pay, license rules and ways to start go on the field's "Learn more" page.
- Mobile-first. Most users will be on phones.
- Accessible: WCAG 2.1 AA contrast, real labels on form fields, keyboard navigable, alt text on images.
- Every listing page shows **Last verified [date]** and links to the program's official website. Pages don't show our `sources` (owner's decision), but every fact still needs them in the data.
- **Show each occupation's pay on its own.** When a career field covers more than one occupation, show each one's pay and education separately, with its name (`jobNames` in `data/reference/trades.json`). Never show one number for the whole field.
- **Pay always comes with the education it takes.** Wherever we show pay for a job, show the typical entry-level education next to it, from the BLS education and training table, with BLS as the source. If a short course alone usually isn't enough for a job at that median pay, say so plainly on the field's "Learn more" page. That's the case when BLS says the job usually takes college, related work experience, or more than a year of training or an apprenticeship. `lib/entry-education.ts` decides this, so don't write it by hand.
- When a fact isn't confirmed, say so and send people to the program's website. Don't leave it out silently on a program page. The owner approved three exceptions: ages when the grades are known, the diploma question on pre-college programs, and financial aid on programs that are free or pay you.
- Present college and trade paths with equal respect. Don't imply one is better.

## When unsure

If a task is ambiguous, or would change the product's direction, the data model, privacy, or cost (paid services, new accounts), don't guess. Do the safe part, then ask under **Needs your decision** in the PR.
