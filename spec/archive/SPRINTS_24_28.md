# Installed workspace and test-first experiments

## 24 · Browser access

The installed process serves the client and API on a random IPv4 loopback port. A two-minute, one-use launch fragment is exchanged for an HttpOnly, SameSite=Strict browser-session cookie. The fragment is removed from the address bar. Cookies span ports, so every process has a random API path. Every API call requires the exact Host and Origin, POST and JSON. There is no wildcard CORS permission. Reconnect opens a fresh launch link through the local operating system and never returns its secret over HTTP. Other programs running as the same user are outside this security boundary.

The static build makes no provider requests. It uses bundled assets and Eliza. Browser-managed model downloads were removed. An unavailable project library, a failed request and a missing browser session have different remedies.

## 25 · Conversation layout

The document scrolls through the conversation. Its compact bar sticks on larger screens. Follow keeps the composer in reach while the reader is near the end. Page older events from named sessions in groups of 200. Temporary sessions keep a bounded in-memory event buffer. Keep navigation aligned across Settings tabs.

## 26 · Local discovery

Fixed Node routes contact /v1/models and /v1/chat/completions on numeric IPv4 loopback only. The provider picker distinguishes refused, malformed, empty, authorization-required and timed-out replies. Live benchmark choices depend on discovery. Recorded filters derive from the saved run index and stay usable during an outage.

## 27 · Test-first workflow

The original SmallCode CLI had real TDD machinery. In the upstream checkout, bin/executor.js dispatched tdd_loop, tdd_begin_cycle, tdd_status, tdd_advance and tdd_reset. The post-write hook ran tests while a loop was active. src/session/tdd_state.js maintained requirements and src/governor/tdd_governor.js interpreted test results. The tool loop could follow a queue and verify the full suite after refactoring. This was separate from a generic retry on errors.

SpudCode uses an opt-in per-request cycle. It starts automatically for each task in TDD mode. The agent picks the behavior and can start another cycle with a test edit. There is no persistent requirement queue or model-callable phase override. The shared Session still owns budgets, tools, fallback and cancellation. Workflow owns verification and revision selection. TestFirst gates persistent writes and observes test output in the Docker worker. Reads and probes remain available. X-ray retains transition, model and worker events locally.

| Current evidence | Allowed next action |
| --- | --- |
| No new assertion | Inspect and change the designated test |
| Missing import after a test edit | Introduce a stub and rerun. An import failure cannot satisfy red |
| Assertion failure in the designated file | Implement or repair the test |
| Passing current suite after implementation | Refactor, begin another cycle or finish |
| Changed test | Revalidate the assertion. A previously confirmed cycle cannot certify an unrelated new test |
| Stop, deadline or stalled | Close with evidence for the selected snapshot and record a separate stop reason |

Start with pytest and node:test on Python CLI, Flask, browser and Hono templates. Other stacks need runner-specific evidence first. Test reports are model-controlled evidence. Independent graders remain separate.

## 28 · Measurement and trace review

Measure spud-s27 with ten models on both challenges. Keep the public guide and the redacted event data separate from private traces. The [results](../../bench/results/spud-s28.md) use the exact original submissions. The [Kiosk investigation](../../docs/kiosk-review.md) compares neutral and skills attempts.

After freezing the measurement, two corrections were checked by replay. Node suite failures can exit zero, so preserve the first setup diagnostic. A corrected test may already pass on the implemented files. Verify that it independently fails on the pre-change implementation in a disposable copy before accepting it as red. A no-op test that passes on both snapshots still cannot unlock green. The Qwen3.5 9B dating and Granite 4.2 8B Kiosk traces both passed this countercheck in Docker. This is replay evidence only. It cannot predict the score of a new model session.

Keep Guided checks as the default while measuring the cost of blocked writes, stale assumptions after a rejected edit and time spent repairing tests. Never copy a private trace into the static build.
