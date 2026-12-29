# projectKillua: Build Plan (v2)

This is the product and technical plan. Build it phase by phase, one PR per numbered step. Follow `CLAUDE.md` for all rules.

**Design principles**
1. **Structured data first, AI second.** Pull everything we can from official APIs and datasets with plain scripts, which are cheap, fast and repeatable. Use AI only for what those sources lack, like deadlines, start dates and age rules on provider web pages.
2. **Only re-check what changed.** Cheap checks (hashes, HTTP headers, API diffs) decide what needs a deep AI re-check. Nothing gets re-read without a reason.
3. **Prove every fact mechanically.** Every extracted fact carries an excerpt, and a script confirms the excerpt really appears on the fetched page. The AI can't "verify" its own work.
4. **Built to grow.** Shared codes (CIP, SOC, provider IDs), separate providers, programs and yearly cycles, multi-state ready, and one data-access layer, so storage can move from files to Postgres without rewriting pages.
5. **Owner time scales sublinearly.** Low-risk changes come in one routine PR the owner can merge at a glance once checks pass. Only risky changes (cost, deadline, eligibility, status, and new listings that don't pass every check for publishing) need a careful review. The owner spot-checks the rest.

---

## 1. The product in one paragraph

A free website where people aged 14–21 find their next step after high school: pre-college programs, skilled-trades paths (trade schools, pre-apprenticeships, registered apprenticeships, summer trade camps), youth programs and, later, teen jobs. It starts in New Jersey. Every listing shows the real cost (paid-to-learn, free, or cost after aid), age and eligibility rules, deadlines, how to apply, a "last verified" date and its sources. An automated pipeline keeps listings fresh and proposes changes as pull requests.

**v1 goals:** about 30 NJ trade listings and about 15 NJ pre-college listings, mobile search and filters, visible trust signals, an error-report form, the update pipeline running, and one metric: "How to apply" clicks by category.

**Not in v1:** accounts, teen jobs, payments, sponsored listings, other states.

---

## 2. Data sources, in order of use

| Priority | Source | Gives us | How we get it |
|---|---|---|---|
| 1 | **TrainingProviderResults.gov** (US DOL) | WIOA-eligible training programs and providers, by state and SOC code. **Discovery only:** DOL flags NJ's data quality, so every published fact must be verified on the provider's own site | Bulk download, no key |
| Paused | **CareerOneStop Web API** (US DOL) | Training programs and providers, youth programs (ages 14–24), apprenticeship offices | Paused, add if registrations reopen. Don't scrape careeronestop.org; its `robots.txt` blocks it |
| 1 | **College Scorecard API** (US Dept. of Education) | Schools and field-of-study data by CIP code and credential level (earnings, debt). No program-level cost. | Free api.data.gov key |
| 1 | **BLS OEWS** | NJ and metro-area wages by SOC occupation code | Bulk file on download.bls.gov, no key and no daily limit. Statewide only for now. |
| 1 | **NJ Training Explorer / ETPL** | NJ-approved programs, costs and outcome report cards | Its open-source code is at github.com/newjersey/d4ad. Check whether program and provider CSVs are published; otherwise use it as a web source. The owner can also email TrainingEvaluationUnit@dol.nj.gov to request a data export. |
| 1 | **apprenticeship.gov** | Registered apprenticeship data and program finder | Public data pages and downloads |
| 2 | **Provider official websites** | Deadlines, start dates, schedules, age and eligibility details, how to apply | Fetched pages, plus AI extraction with verified excerpts |
| 3 | Reputable news or government press releases | Context only (e.g. a program closing) | Never the only source for a listing fact |

Never use forums, review sites, SEO directories or "best trade schools" lists.

**What to look for first:** programs that pay you to learn, then free ones, then ones open to ages 14–17. `docs/SOURCES.md` lists the official sources we checked for these and which ones are usable.

**Fetching etiquette:** identify our crawler with a clear User-Agent and contact URL (the `/crawler` page on the live site, which nothing else links to, never personal details), respect `robots.txt`, keep it to 1 request per second per domain, use conditional requests (`If-None-Match` / `If-Modified-Since`), and cache responses within a run.

---

## 3. Data model

v1 stores data as JSON files in the repo, validated by Zod schemas in `lib/data/schema.ts`. **All reads go through `lib/data/repository.ts`.** Pages never read files directly. Until the first real program is added, local dev and Vercel previews show the fake listings in `data/_examples/` with a banner; production never does. That makes moving to Postgres later a swap of one module.

```
data/
  providers/<state>/<provider-slug>.json
  programs/<state>/<program-slug>.json      # includes its offerings (cycles)
  candidates/<source>/<id>.json             # raw normalized records from ingest, not published
  candidates/decisions.json                 # leads a person ruled out, or checked for duplicates
  universe/<category>.json                  # every place on official NJ lists that could have a program for us, including employers and cities
  reviews/<slug>.json                       # the second reading of each new listing that published itself
  universe/watchlist.json                   # the pages where each of those lists its programs, read again on a schedule
  universe/checks.json                      # what we found at each. "Listed" and "draft" come from our listings
  reference/occupations.json                # SOC codes, titles, NJ wages (from BLS)
  reference/trades.json                     # our trade taxonomy mapped to SOC and CIP codes. `onHold` fields only collect leads
  reference/licenses.json                   # NJ license rules for each trade, with sources
  reference/aid.json                        # ways to pay for training or college, with sources
  reference/apprenticeships.json            # what the Apprenticeships explained page says, with sources
  reference/working-under-18.json           # what New Jersey says about working under 18, with sources
  state/source-state.json                   # per-URL hash, etag, last-modified, last-checked
```

### Provider
`slug, name, type (union | employer | community_college | vocational_school | private_school | university | nonprofit | government), website, state, county, city, externalIds { careerOneStopId?, ipedsUnitId?, etplProviderId? }, sources[], lastVerified`

### Program (what it is; mostly stable)
```ts
{
  slug, status: "published" | "draft" | "closed" | "archived", archivedReason?,
  sponsored: false,
  title, providerSlug,
  category: "pre_college" | "trade_school" | "vocational_high_school" | "pre_apprenticeship" | "apprenticeship" | "summer_trade_camp" | "youth_program" | "summer_job",
  dualEnrollment: boolean,          // college classes during the school year, while in high school. Only for pre_college
  trades: string[],                 // keys from reference/trades.json
  codes: { cip?: string[], soc?: string[], rapidsOccupation?: string[] },
  externalIds: { careerOneStopProgramId?, etplProgramId?, apprenticeshipGovId? },
  summary, description,             // plain-language text; must not state facts absent from the fields
  location: { format, city, county, state, zip? },
  eligibility: { whoApplies, minAge, maxAge, gradeLevels, diplomaOrGedRequired, residencyRequired, otherRequirements[] },
  cost: { type: "paid_to_learn" | "free" | "low_cost" | "paid", tuitionUsd (whole program), perCreditUsd, hasHigherPrices, stipendOrWage, financialAid[], costNotes },
  job: { payType: "hourly" | "stipend", payUsd, payMaxUsd, payYear, hours, workingPapers },   // only for summer_job
  credentialEarned, outcomes,       // outcomes only from official data
  howToApply: { url, steps[] },
  offerings: Offering[],            // yearly or seasonal cycles
  sources: Source[],
  lastVerified, verificationNotes,
  freshness: { tier: "hot" | "warm" | "cold", nextCheckDue }   // set by the scheduler
}
```

### Offering (one cycle; changes yearly)
`{ id, term (e.g. "Summer 2027"), applicationOpens?, applicationDeadline? or applicationDeadlineApprox? (when no exact day is posted), detailsNotPostedFor? (a year, like 2027), rollingAdmission?, startDate?, endDate?, duration?, schedule?, status: "upcoming" | "open" | "closed" | "unknown" }`

`unknown` shows as "Check the program's site for application status". We use it whenever a page doesn't clearly say applications are open. `open` needs a source that says so, or an opening date.

The stored `status` is what the source last showed. **Pages show a status worked out from the dates at build time** (`lib/data/status.ts`, using New Jersey's date), so a passed deadline is never shown as open even if the data is stale. The stored value is used only when the dates don't settle it, or when it's `closed` (a program can fill up early). When every offering is closed, the program shows as closed.

A new year means adding a new offering, not rewriting the program.

### Source
`{ url, sourceType: "api" | "dataset" | "webpage", retrievedAt, supports: string[] (field paths), excerpt (≤25 words; required for webpage sources), apiRecordId? }`

Or a written answer from the program: `{ sourceType: "provider_confirmation", confirmedOn, answeredBy (job title and organization), quote (their exact sentence), supports }`. It has no contact details, and it needs re-confirming every 6 months. The outreach emails are in `docs/outreach/`.

### Validation (`npm run validate:data`)
- Every file matches its schema, slugs are unique, every `providerSlug` exists, and every trade is in `reference/trades.json`.
- `reference/occupations.json` covers exactly the jobs in `reference/trades.json`.
- A `published` program has: title, provider, category, summary, location.format (or a `verificationNotes` that says why it's missing), cost.type (a vocational high school may leave it out if `verificationNotes` says why, and the site shows "Cost not confirmed"), howToApply.url, at least one source, and lastVerified.
- Every non-null factual field appears in some source's `supports` list.
- `low_cost` means $500 or less for the whole program, or for a 3-credit course if it's priced per credit, and it needs the actual price. A `paid` program that cheap has to be `low_cost`.
- Time-based checks are **warnings** here, so an out-of-date listing never blocks an unrelated PR: an offering still marked open or upcoming after its deadline, `lastVerified` older than 30 days, a program's written answer older than 6 months, and a program in `force-check.json` whose `checkBy` day has come.
- In the updater's health report (`npm run health`), these become **errors**: a passed deadline not marked closed, `lastVerified` older than 60 days on a `published` program, a written answer older than 6 months on a public one, and a `force-check.json` program that's due.
- Every number in `cost` and every date in an offering must appear in its supporting excerpt or API record (checked by the verifier, section 5).

---

## 4. Pages

| Route | What it shows |
|---|---|
| `/` | Headline and search, paths, three questions for people who don't know where to start (closed until opened), next deadlines, career fields and pay |
| `/explore` | A list of programs, with the chosen one open beside it on wide screens (from `/programs/<slug>/details.json`, made during the build). On phones, a program opens its own page. Search and filters: high school status, age, career field (or a whole group), cost, county, type, format, and "open now" or "due in the next 30 days." Each choice shows how many programs it leaves. Filters live in the URL. Paginated, 18 per page. Search knows everyday words (`lib/search-words.ts`) and fixes small typos. The age and school filters keep programs whose rules are unknown, list confirmed fits first, and say so. |
| `/programs/[slug]` | Cost, status and an apply button first, then who can apply, dates, how to apply, questions to ask about anything unconfirmed, the deadline as a calendar file, a "Last verified" badge, links to the program's website for anything unconfirmed, and a report link. Sources stay in the data and are not shown |
| `/apprenticeships` | What an apprenticeship is, how it compares with career training and college, what you need, and what to do at each age. Its facts are in `reference/apprenticeships.json` |
| `/career-training`, `/career-training/[field]` | Career field explainers, grouped by `group` in `reference/trades.json`, with NJ wages from `reference/occupations.json` (BLS), the path to licensure, and related programs |
| `/working-under-18` | New Jersey's rules for working under 18, only from the state Department of Labor |
| `/paying-for-it` | A guide to free, paid-to-learn and aid options, with links to official pages |
| `/report`, `/privacy` | Feedback and policy pages |
| `/crawler` | For website owners who see our crawler. It must stay live, or the crawler stops |

**"Last verified" badge** (cards and program pages): plain text up to 30 days, a gray badge from 31 to 60, amber with "May be out of date" after 60. The day limits and the low-cost limit live in `lib/data/limits.ts`, which the validator, and the badge use.

**Performance:** program pages are statically generated. The `/explore` search uses a compact build-time index (`/search-index.json`, generated during the build by `app/search-index.json/route.ts`, with only the fields the cards and filters need) that's filtered in the browser. When there are more than about 2,000 published programs, switch search to Postgres full-text search (see section 8).

---

## 5. The data pipeline

Four steps. Steps A and C are plain scripts. Step B is the only part that uses AI.

**A. Ingest (scripts, no AI)**: `scripts/ingest/*.ts`
- `training-provider-results.ts`: NJ training programs filtered to our trade SOC or CIP codes, noting which matched → `data/candidates/training-provider-results/`. Discovery only: nothing from it is published without checking the provider's own site. Its website links are often another provider's, so links and costs aren't saved.
- `universe.ts` (`npm run ingest:universe`): the coverage lists of vocational districts, colleges and apprenticeship sponsors → `data/universe/`. Run it by hand about once a year. It leaves out the contact people in the federal sponsor file.
- `careeronestop.ts`: paused, add if registrations reopen.
- `scorecard.ts`: NJ institutions and fields of study for our CIP codes → `data/candidates/scorecard/`. Scorecard has only 4-digit codes, so a match may turn out to be a related program.
- `bls-oews.ts` (`npm run ingest:bls`): NJ wages for our SOC codes → `data/reference/occupations.json`. Reads the bulk file, not the API, whose daily limit without a key is easy to hit. It also reads the typical entry-level education, experience and training for each job from the BLS education table (national).
- Each record is normalized to a common candidate shape with automatic provenance (`sourceType: "api"`, the record ID, and the retrieval date).
- Dedupe and match against existing providers and programs using `externalIds`, then a normalized name plus city. TrainingProviderResults.gov has no federal school IDs, so its providers are looked up in the federal school directory (IPEDS). Any that aren't clear are listed for a person to check, never guessed. `npm run leads` shows the result: one line per provider and trade that isn't listed yet.

**B. Enrich (AI, only where needed)**
- For a candidate worth listing (relevant to ages 14–21, in a covered trade or pre-college) or an existing program flagged as changed: fetch the provider's official page, extract its main text, and fill in only the fields the structured data lacks (ages, deadlines, dates, schedule, how-to-apply steps, cost details).
- Each extracted field records a source with a verbatim excerpt. The full procedure is in `docs/ENRICH.md`.
- Relevance rules: skip programs for working adults only (e.g. requiring 21+ or years of experience), and skip anything outside NJ in v1. Leads that were ruled out are kept in `data/candidates/decisions.json`, so they don't come back.

**C. Verify (script, no AI)**: `scripts/verify.ts`
- Re-fetches each webpage source (or uses this run's cache) and confirms every excerpt appears in the page text, after normalizing whitespace and punctuation.
- Confirms each number or date in a field appears in its excerpt or API record.
- Can't look up a program's written answer. It checks the quote for numbers, dates and links, and the owner checks the quote against the email. After 6 months the answer counts as unchecked.
- A site that's down or blocks us proves nothing, so those facts are reported as unchecked and kept, but the listing doesn't count as verified.
- Any other failure → the field is set to `null` and the program is flagged under **Needs your decision**. It's never published on a failed check.

**D. Propose (PRs)**
- **Routine PR** (`label: auto-merge-ok`): only refreshed `retrievedAt` and `lastVerified` dates, fixed redirects to the same domain, wording changes in summary or description, and new reference data. The daily updater's routine PR merges by itself once every required check passes (`.github/workflows/auto-merge.yml`). The check that decides runs from `main`, so a PR can't change its own rules. The owner merges any other.
- **Review PR** (`label: needs-review`, once a week on Monday, or right away for a deadline under 14 days off or a program that opened, closed or ended): any change to cost, deadlines, eligibility or status, new or archived programs, source conflicts, and verifier failures. Each item shows before → after values and the source link.
- **New listings that can publish themselves** (`label: auto-publish`): a second scheduled task, the reviewer, finds every fact again without seeing how the first reading got it. If it agrees, every source is official, and GitHub verifies every fact again, the listing goes live (`.github/workflows/auto-publish.yml`, rules in `lib/publish/rules.ts`). Otherwise it goes in the Review PR.
- `npm run changes` sorts the files and writes the before → after tables. A file with any change that needs review goes in the Review PR as a whole. Anything the script doesn't recognize goes to review.
- CI fails a PR labeled `auto-merge-ok` if it contains anything that isn't routine.
- If nothing changed, no PR is opened.

---

## 6. Freshness scheduler (only check what's due)

`scripts/schedule.ts` assigns each program a tier and a `nextCheckDue` date:

| Tier | When | Re-check every |
|---|---|---|
| **hot** | A deadline within 45 days, an offering "open," or the program was changed in the last 14 days | 3 days |
| **warm** | Published, no deadline soon | 14 days |
| **cold** | Closed, or a stable program between cycles | 45 days (and around when the next cycle usually opens) |

A program is also due on the day after a deadline, on the day applications open, and a year after they last opened. If it moves to a hotter tier, it's due by that tier's schedule.

Each run (`npm run schedule`):
1. **Cheap pass (no AI), every listing due:** ask each source page whether it changed (a conditional HTTP request and a fingerprint of its words), check that every excerpt is still there, and check the apply link. If nothing changed, `lastVerified` moves to today. Providers are checked every 14 days.
2. **Deep pass (AI), only listings with a reason:** a page changed, an excerpt or page is gone, the apply link broke, a deadline passed, someone asked for a re-check, or a site failed 3 checks in a row. Run steps B and C. When a shared page changes, every program that uses it is flagged.
3. **Per-run cap:** at most 25 deep checks per run, closest date first (a deadline or a `checkBy` day), then oldest `lastVerified`. Leftovers carry over to the next run. Clicks aren't used for the order yet, because reading them needs privileged database access (section 9).
4. **Watchlist** (`npm run watch`): read the pages where each place in `data/universe/` lists its programs. Summer, pre-college and youth pages weekly December–March, summer job pages weekly January–April, the state's summer youth jobs grant weekly January–March and daily in April and May, everything else monthly. It prints only the lines and links that are new. New programs become leads in `data/candidates/watchlist.json`, and then listings.
5. Bulk ingest (step A) runs **weekly**, not every run. BLS data updates **yearly**.

**What it remembers** is in `data/state/`: `pages.json` (each page's fingerprint and last answer), `schedule.json` (the deep-check queue, and when each program's facts last changed), and `watch.json` (short codes for what we've already looked at on each watchlist page, never its words). A listing leaves the queue only when its own `lastVerified` changes on `main`. So if a correction is still waiting in a review PR, the old facts are never marked as checked.

---

## 7. Automation setup

- **GitHub Actions: CI on every PR.** Runs `validate:data`, `test` (Vitest), `lint` and `build`. Required to pass before merging. Passed deadlines and stale `lastVerified` dates only warn.
- **Claude scheduled task: the reviewer, every day,** about two hours after the updater. Reviews new listings (Part 3 of `docs/UPDATER.md`).
- **GitHub Actions: Monday digest** (`.github/workflows/digest.yml`). Posts an issue with what went live that week, what's waiting, and five random listings for the owner to spot-check. The owner's comments on it lead to fixes on the next updater run.
- **GitHub Actions: daily rebuild** (`.github/workflows/daily-rebuild.yml`, just after midnight New Jersey time). Calls a Vercel deploy hook so open/closed status stays current. The hook URL is stored as the GitHub Actions secret `VERCEL_DEPLOY_HOOK_URL`.
- **GitHub Actions: weekly ingest** (`.github/workflows/ingest.yml`, Mondays). Runs step A with no AI and opens (or updates) one "Dataset refresh" PR if candidates or reference data changed, after running all the checks. If a source fails, its old data is kept and the run is marked as failed. API keys are stored as GitHub Actions secrets.
- **Claude scheduled task: every day.** Runs the freshness run in section 6 plus enrichment of the best new candidates (max 15 new programs per day December–March, 5 the rest of the year). Prompt lives in `docs/UPDATER.md`. Its cloud environment needs network access to the APIs above and to provider websites. API keys are stored as network secrets, never in the repo.
- **Data health report** (`npm run health`), included in every updater PR: share of published programs verified within 30 days, broken links, drafts waiting, deep checks done and carried over, candidates waiting, the next listings to fill in a missing age or deadline for (paid and summer first, `lib/gaps.ts`), and how much of New Jersey we cover by category and county. Passed deadlines and `lastVerified` dates over 60 days old are errors here.

**Later scale option:** if the volume of deep checks outgrows the scheduled task, move step B into a GitHub Action that calls the Claude API in batches. The pipeline design doesn't change.

---

## 8. Scaling thresholds (plan now, build later)

| Trigger | Change |
|---|---|
| More than about 2,000 published programs, or a second state | Move programs, providers and offerings into Supabase Postgres, with the same schemas mirrored as tables and RLS read-only for the public. Swap `repository.ts`. Use Postgres full-text search for `/explore`. Keep sources and history in a `program_versions` table. |
| Review PRs regularly over 40 items | Split review PRs by county or trade, and add a small admin review page |
| Providers want to update their own info | Verified provider accounts (an email domain matching the provider's website), with their edits going into the same review queue |
| New state | Add `data/*/<state>/`, state-specific ingest filters, and state aid programs on `/paying-for-it` |

---

## 9. Supabase (user-created data only in v1)

**`apply_clicks`:** `program_slug, program_type, clicked_on` (a date in New Jersey, with no time). RLS on, `anon` can insert only, nothing about the visitor.

**`error_reports`:** `id, created_at, program_slug (nullable), page_url (nullable), message (≤2000 chars), status (new | reviewed | fixed)`. RLS on, `anon` can insert only, no personal fields. In v1, the owner reads reports in the Supabase dashboard and can add a program slug to `data/state/force-check.json`. Each entry is `{ program, checkBy, reason }`. The scheduler treats a listed program as due for a deep check in time for its `checkBy` day, or on the next run if that's `null`, and removes the entry once it's done. An entry can also be `{ aid, reason }`, for something in `reference/aid.json` that needs re-checking every run. That one stays until its reason is settled. (Letting the updater read reports directly would need privileged database access, so it waits until there's a secure server-side design the owner approves.)

---

## 10. Build phases (one PR per numbered step)

### Phase 1: Foundation
1. Schemas (`lib/data/schema.ts`), the `repository.ts` data-access layer, `validate:data`, Vitest set up with schema tests, the CI workflow, and 3 fake example programs plus a provider in `data/_examples/`
2. Program pages and `/explore` with a basic list, read through the repository layer, mobile-first
3. Filters, the build-time search index and pagination, with filters kept in the URL

### Phase 2: Data pipeline (before adding listings in bulk)
4. `reference/trades.json` (electrical, HVAC, plumbing, carpentry, welding, mapped to SOC and CIP codes) and the BLS OEWS ingest
5. TrainingProviderResults.gov and College Scorecard ingest → candidates, with dedupe and matching. *(College Scorecard needs the owner's api.data.gov key.)*
6. Enrichment procedure and `scripts/verify.ts`, with tests that prove a made-up excerpt fails. Includes a short first version of `/how-we-verify` that explains our crawler, because its User-Agent links there and the page must be live before we fetch any provider website
7. **First 30 NJ trade programs**, built through the pipeline, prioritizing Essex and nearby counties, free and paid-to-learn options, and ages 16–21
8. **15 NJ pre-college programs**

### Phase 3: Trust and feedback
9. Last-verified badges, source lists, and the full `/how-we-verify` page (removed for now, at the owner's request)
10. The `error_reports` migration and the `/report` form (honeypot field, length limits)
11. Cookieless Vercel Web Analytics that records only page paths, plus "How to apply" clicks by program type in our own `apply_clicks` table (free, and no visitor data). Query parameters are never recorded (see `CLAUDE.md`), with a test that proves they're removed

### Phase 4: Freshness and automation
12. `scripts/schedule.ts` (tiers, the cheap pass, priority and caps), the `health` report, and the routine/review PR split with labels
13. The weekly ingest GitHub Action
14. `docs/UPDATER.md`, the exact prompt and setup steps for the owner's every-3-days scheduled task

### Phase 5: Guides and content
15. The career training pages (they started as `/trades`, with 5 trades)
16. The `/paying-for-it` guide
17. Home page polish and SEO (metadata, sitemap, Open Graph)

---

## 11. Owner setup checklist (things Claude can't do)

- [ ] Paused: **CareerOneStop Web API** key. Request one if registrations reopen (careeronestop.org/Developers)
- [x] Get an **api.data.gov** key for College Scorecard (free)
- [x] Add the api.data.gov key as the **GitHub Actions secret** `DATA_GOV_API_KEY` before step 13. (It's already a **network secret** in the Claude cloud environment.)
- [ ] In GitHub (Settings → Actions → General), turn on **Allow GitHub Actions to create and approve pull requests**, so the weekly refresh can open one
- [ ] Create the Vercel **deploy hook** for `main` and save its URL as the GitHub Actions secret `VERCEL_DEPLOY_HOOK_URL` (steps in `README.md`)
- [ ] Turn on **Web Analytics** in the Vercel dashboard (Analytics → Enable). Nothing is recorded until then.
- [ ] Optional: email **TrainingEvaluationUnit@dol.nj.gov** to ask for an NJ ETPL data export
- [ ] In GitHub: add the `main` ruleset (steps in `docs/UPDATER.md`, Part 1). The updater's routine PR can't merge by itself without it
- [ ] Create the Claude scheduled task once step 14 is merged (steps in `docs/UPDATER.md`)
- [ ] **Before the site grows, have a lawyer review `/privacy`.** Ask about users under 18, New Jersey and US children's privacy rules, and whether the site needs terms of use

---

## 12. Updater run procedure (summary; full prompt in `docs/UPDATER.md`)

1. `npm run schedule` on a clean `main`: finds due listings and runs the cheap pass.
2. Bring back changes still waiting for the owner.
3. Deep-check the top 25 flagged items with enrich + verify.
4. Read the watchlist pages that are due, and save the new programs on them as leads.
5. Enrich the best new candidates, up to 15 a day December–March and 5 otherwise, as drafts, or as published if every required field is verified.
6. Run `validate:data`, `test`, `lint`, `build`, `health` and `changes`.
7. Open the Routine PR (`auto-merge-ok`), which merges by itself. Save anything for review on the branch `claude/updater-waiting`, and on Monday open it as one Review PR (`needs-review`). `npm run changes` says if something is urgent, and then it opens that day. Each has the health summary. `npm run changes -- --commit` makes their branches.
8. Push new listings that might publish themselves to `claude/updater-new`. The reviewer looks at them later that morning, and opens a PR with the ones it agrees with (`auto-publish`), which merges by itself once GitHub has checked them again.
9. Never merge. Never change code outside `data/` during an updater run.
