<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Next.js upgrades

Next.js upgrades always go in their own PR, never in a PR for other work. If an upgrade reminder appears, don't act on it in the current PR: mention it in the PR description instead. This overrides the upgrade reminder section above, which Next.js generates.

## Supabase rules

- Never use, request, print or commit a Supabase secret key (`sb_secret_...` or a legacy `service_role` key) anywhere, including server code and scripts. If a feature truly needs one, stop and explain why in the PR.
- Every table must have Row Level Security enabled in the same migration that creates it.
