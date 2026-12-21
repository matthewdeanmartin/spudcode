---
name: spudcode-core
description: Use when debugging SpudCode internals or changing session behavior, tool schemas, retries, or workflow state across runtimes.
---

# Change the harness

Start with the smallest failing turn. Capture fictional input, tool menu, expected state transition and actual event. Keep secrets, user files and private recordings out of fixtures.

1. Trace the entry point in `scripts/web.cjs`. For the server follow `src/spud/web.js` into `src/spud/session.js`. For browser execution inspect `ui/applets.js` and `scripts/browser-session.cjs`. Browser sessions share the loop through an explicit module allowlist. Keep host dependencies out of portable modules.
2. Follow one call through systemPrompt, the offered schemas, the model reply, argument handling, execution and recorded result. Check the selected workflow. Investigate filters tools before the request. A missing call, rejected argument and failed execution require different fixes.
3. For a new tool cover its schema, handler, unavailable modes and any replay formatting. Inspect `batch.js` before treating a call as read-only. Test cancellation and failing calls alongside success. Verify that a failed edit leaves the snapshot intact.
4. Use a scripted model and a local project fixture. Assert on the resulting files and event order. Run `node --test test/spud-session.test.js test/spud-guidance.test.js` and `npm test`. For portable changes run `npm run test:applets` with the required browser installed.

Describe which consumers changed, which checks ran and any behavior you could only infer. For provider transport use the provider skill. For screen changes follow AGENTS.md.
