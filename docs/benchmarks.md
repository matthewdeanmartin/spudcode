# Benchmarks

The public demo has 110 recorded OpenRouter attempts across two tasks. The first 30 compare guided runs with a tool-only baseline. Another 40 pair greeting examples with neutral starters across ten models and two tasks. Filter by **Greeting** or **Neutral**, select a run and choose **Compare** to inspect the matching attempt. Another 20 add project instructions to the neutral templates. Filter by **Skills** and use **Compare neutral starter**. These experiments used different harness versions. Compare starters within the paired experiment. Compare tool choices, inspect a failed patch and look at elapsed time. Missing submissions count as zero. The kiosk score measures the data store. Review the starter-file indicators as well. The test report shows whether the project's tests caught a deliberately broken store. An untouched test file can pass without testing the requested features. A single attempt cannot establish which model is best.

For a new run, use **Benchmarks** or `/bench` in the installed sandbox after setup. Choose a model from the active [local or OpenRouter provider](./fast-feedback.md), Second Date or the kiosk blog, a strategy and a time limit of 1–766 seconds. Each starts a fresh Docker project.

* **Agent** gives the model tools.
* **Guided** adds public checks and recovery.
* **Template** also supplies a starting layout.
* **TDD** uses a neutral starter and asks for a failing test before implementation.

Private traces, proposed edits, resulting files and scores stay under `~/.spudcode/runs`. Use `/runs` and `/replay` or compare in the web interface. Eliza practice sessions never enter these results.

[Starter experiment results](https://github.com/matthewdeanmartin/spudcode/blob/main/bench/results/spud-s22.md) · [Benchmark methodology](https://github.com/matthewdeanmartin/spudcode/blob/main/bench/README.md) · [Recorded results](https://github.com/matthewdeanmartin/spudcode/blob/main/bench/results/spud-s9.md)

## Compact skills

[Model scores and timing](https://github.com/matthewdeanmartin/spudcode/blob/main/bench/results/spud-s23.md)

In an installed template project, open **Settings → Guidance** to inspect and enable the short project instructions for subsequent turns. Switching projects resets this to the startup setting. Set `SPUD_TEACH=1` before launch to opt in by default. Session Projects have no project skill. Debugging and test-driven development guides load on demand via `use_skill`.

For a repeatable OpenRouter test outside CI, run `node bench/router.js --template --teach --all` or add `--kiosk` before `--template`. This requires Docker and the existing provider configuration. Model requests incur charges.

## Test-first experiment

[Model scores, stop reasons and phase counts](https://github.com/matthewdeanmartin/spudcode/blob/main/bench/results/spud-s28.md)

The last 20 recordings use **TDD** with automatic skills disabled. Select **Recorded strategy → TDD** to compare these with the neutral starter. The phase named **green** means an assertion failed and the bot can implement. **Refactor** means the checks passed. A high independent score can coexist with a stalled session. The grader evaluates submitted files after the turn ends.

## Session evidence

[Read the investigation into Kiosk's 25-point drop](./kiosk-review.md). To explore local runs select **Benchmark X-ray**. Use **Inspect a private benchmark trace** for a saved run JSON. No upload is required. Search for an error, filter by event type and expand the matching rows. Historical private runs may have only tool summaries. The public demo includes only filtered replays.
