# Epic · Browser projects that keep working after you close the tab

Status — proposed. The installed app is the target. The public demo has no local worker.

A user starts a Python applet with a local Granite model, chooses **Run in background**, closes every SpudCode window and later opens Jobs to inspect the tests and continue editing the result. A second user does this with a website and OpenRouter on a managed Windows machine without Docker. Neither needs to run a benchmark.

## Execution contract

- The foreground mode stays available. Closing its page can dispose its workers. A service worker or a timer in a hidden tab cannot promise durable, long-running inference.
- The existing detached job process in src/spud/jobs.js owns a dedicated headless Chromium instance, isolated context and temporary profile. Reuse discovery and sandbox launch checks from bench/applet-browser.js. Prefer an installed supported browser and show setup guidance if enterprise policy blocks launch. Never disable Chromium sandboxing or fall back to a host shell or Docker.
- Extract the portable session loop from ui/browser-work.js. Feed the same project snapshot, tool catalog, guidance, DAG, model sampling and runtime assets to foreground and background. Keep agent commands, applet code and tests inside the browser. Node serves pinned assets, brokers inference and commits validated updates using the browser-turn contract. Expose a single-job capability, never ambient library access, account credentials or arbitrary URLs to generated code.
- Persist a versioned job with project and session IDs, expected revision, immutable execution choice, provider/model reference, run ID, workflow position, attempt, lease generation and heartbeat. Only one writer per project. Starting a job on a busy project explains how to inspect or stop it. Opening another project or reconnecting a viewer cannot submit another request.
- Queued → starting → running → completed, failed, interrupted or cancelled. Record cancellation intent durably before aborting inference and closing the browser process tree. A stale worker loses its right to commit. Checkpoint acknowledged file changes, tool results, turn IDs and pending request IDs atomically. On uncertain inference completion show possible charges and require an explicit retry. Keep partial files and transcript with an interrupted marker. Restart the UI freely. System sleep suspends work. Machine restart may require recovery.
- Default to one active browser job with a configurable queue. Observe available process memory, asset downloads and warmup, inference and tool time, checkpoint age, tests, spend and errors. Mark unavailable measurements explicitly. Avoid memory quotas and do not load Pyodide for a website. No background task survives uninstall by design.

## Delivery

1. **Shared runner.** Extract the interactive loop, use production asset serving and run identical scripted turns against foreground and headless modes. Compare file hashes, tool events and test outcomes for website, JS, Python and Wasm. Preserve explicitly unsupported tools.
2. **Detached execution.** Extend the job dispatcher with a browser backend, sandbox preflight, scoped broker and project lease. Offer background only when supported. Close the page and UI server during a delayed turn, restart and verify one answer and one revision. Recheck existing Docker jobs.
3. **Recovery.** Exercise queued cancellation, abort during inference, duplicate start, worker crash, browser crash, asset failure, lost lease, sleep and stale checkpoint after reboot. Verify cleanup, no silent re-billing, useful errors and safe continuation from the last committed state.
4. **Operations and teaching.** Show runtime, queue, progress, measurements and recovery actions in Jobs. Test a restricted Windows account without Docker, offline cached assets and a machine with both backends. Record the close-and-return journey for the tour. Document browser discovery, first download, remaining awake and cancellation.

Done when a user can verify which environment executed every step, recover partial work and open the completed artifact from Jobs with the original UI gone.
