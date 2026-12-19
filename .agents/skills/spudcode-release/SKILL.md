---
name: spudcode-release
description: Use when publishing documentation, updating bot guides, preparing a disconnected release or diagnosing missing local assets.
---

# Ship the handbook

Read `docs/offline.md` before staging a release. Work from a reviewed tree. Keep the project's private state, provider configuration and recordings out of every output.

1. Change the source. Use `docs/` for articles, `ui/routes.js` for navigation and `ui/help.js` for shared quick help. Check that every new article is reachable. Keep links relative and bundle media locally.
2. On a connected development machine run `npm run docs:setup` and install root packages with `npm ci --ignore-scripts --no-audit --no-fund` if needed.
3. Run `npm run build:handbook` then `npm run build:pages` sequentially. Both use VitePress's temporary directory. Inspect the generated agent index, capability manifest and changed binary size. Verify that the only skill files exposed are intended for publication.
4. Run `npm test`, `npm run test:handbook` and `node scripts/site-check.cjs`. Check the documented installation paths with `node scripts/handbook.cjs` before relying on an installed workspace. Use the matching release media.
5. Include the refreshed installed archive and generated index with the sources. For the target transfer include the dependencies and images appropriate to its platform. Verify IDs against trusted staging records.

List what was tested with external requests blocked and what was actually tested on disconnected hardware. A successful site build alone proves neither.
