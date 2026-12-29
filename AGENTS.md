<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## ATHLEAT repository conventions

- Read the installed Next.js guide for the code you are changing. Use the existing package lock and scripts.
- Keep feature logic in its existing feature module, pure calculations in the domain layer, and provider credentials and calls on the server.
- Authenticate and scope private requests server-side. Preserve RLS, canonical units, saved snapshots, and user-local dates. Capture schema changes in additive migrations and keep the typed database contract aligned.
- Add focused tests alongside changed behavior and run npm run lint, npm run typecheck, npm test, and npm run build. Use synthetic accounts in disposable environments for auth, RPC, and RLS integration checks.
- Work on a dedicated branch when Git metadata is available. Preserve unrelated edits and update the continuation checkpoint before handing off.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
