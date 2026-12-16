# Benchmarks

## Analytics

Open **Analytics** in the main navigation. The page uses benchmark summaries, separate from project sessions. The published data contains the 130 replays plus ten [earlier Second Date grades](https://github.com/matthewdeanmartin/spudcode/blob/main/bench/results/spud-s6.md). The baseline pairs sprint 6 for Second Date with sprint 7 for Kiosk. The sprint 22 greeting and neutral variants used the same harness with different starter files.

| Report | How to use it |
| --- | --- |
| Harness trends | Follow the mean number of passing checks for each app. Select one model or keep the same models across stages. Matching is per challenge. |
| Model frontier | Choose a challenge and harness. Select a point to inspect a model. A model qualifies when no other measured model is faster with at least the same score, or scores higher in the same time. A timed submission is required. |
| Compare runs | Choose two conditions. The summary weighs matched models equally. Green indicates more checks or less time. Red indicates fewer checks or more time. Swap the direction to reverse the comparison. |
| Cross-tabs | Compare models by harness or challenge, or count stop reasons by harness. Sort on a column and select score, speed, cost, tool usage or another measure. |
| Challenge scores | Rank the two Python tasks out of 18. Compare with earlier Second Date and Kiosk means, or select one earlier condition. Check pass rates show all attempts and submitted programs separately. |

### Open a benchmark session

Choose **Analytics → Recordings** and filter by challenge and model, or select an attempt under **Benchmarks**. Choose **Open in Session Viewer**. The installed app also finds local batches in the managed benchmark directory. A private recording can include the task, tool arguments, full replies, failed checks, starter files and final code. The Benchmark tab keeps the independent grade separate from the agent's stop reason. Use Timeline, Files and Failures to investigate, then download the offline miniwebsite or report. You can also open a raw batch JSON from Session Viewer. Public replays omit private data. Earlier runs with no recording show scores only.

### Bonsai study

Choose **Analytics → Data → Bonsai study → Recordings**. This separate collection contains eight attempts, one per task before and after the sprint 47 harness changes. Select a row to read the diagnosis and inspect the grade. The installed app can pair it with the raw trace when available. The two Python pair tasks use the calibrated v2 grader for both conditions. Opening the earlier private reader recording shows its original v1 transcript and a note explaining the rescored result.

The total went from 10/36 to 9/36. Kiosk went from zero to nine and Password did the opposite. The model saved the working Kiosk store before receiving the new advice, and no calls triggered automatic normalization in the second batch. This comparison cannot establish that the changes improved or reduced capability. [Read the evidence](https://github.com/matthewdeanmartin/spudcode/blob/main/bench/results/bonsai-s45.md).

### Adding your runs

In the installed app, run a benchmark and choose **Analytics → Refresh**. Use **Data** to switch between published results and your own results by provider. Once you have OpenRouter runs you can also compare those with the published series. Only summaries ever feed the charts. **Export data CSV** saves the entire selected data source, including attempts outside the current report filters. Local model identifiers may include machine paths. Review before sharing.

New single benchmarks record a Git revision when available, UTC start time, provider, strategy, time limit, guidance and batching settings. The OpenRouter cohort script also writes summary files under the ignored `.smallcode/benchmarks/analytics/` directory. Historical replay data is bundled separately. Earlier personal summaries without build or provider metadata are labeled unknown. A Git revision identifies the committed checkout and cannot distinguish uncommitted edits.

Results group by build, UTC day and settings. To compare repeats on the same day, check **Separate repeat attempts**. Attempt numbers follow start order within each model and challenge. They do not guarantee identical seeds. Otherwise a cell averages scores across attempts and uses median elapsed time. The trend gives each model equal weight. Missing submissions contribute zero. A numeric zero may also come from submitted code that passed nothing. Cancelled, unfinished and failed jobs are excluded. A graded attempt can still have a provider error or hit a deadline. Missing timing and cost data stay blank.

Treat these comparisons as observations. Different tools, prompts, models, network conditions and provider routing can all move the lines. Kiosk evaluates storage behavior only. Estimated Granite seconds, where recorded, use the [same-work projection](./fast-feedback.md).

## Python CLI pilot

Both challenges use the Python CLI starter and pytest. The model can inspect files, edit, run commands and receive feedback from two public examples. After the session ends, an independent grader checks the final program in Docker. A starter with no implementation changes earns no credit. A high score measures behavior and says nothing about whether the agent wrote useful tests.

* **Password generator** takes a length, comma-separated character classes and exclusions. It must cover each requested class and reject impossible policies. The grader includes a 13-digit password, exclusions leaving one usable symbol, and fresh samples. Passing these examples cannot establish security. Random output can give an incorrect implementation different scores across invocations.
* **CLI reader** prints one numbered UTF-8 page per invocation. It must preserve indentation and blank lines, save the page number by name in bookmarks.json beside the program and load it from another working directory after a second bookmark is saved.

The original pilot uses v1. New Python pair runs use v2. Invalid options need a working positive control, generators must pass repeated samples, and reader defaults are checked separately from Unicode and indentation. Keep v1 and v2 scores separate. The installed viewer and Analytics recordings show the rubric.

The [pilot review](https://github.com/matthewdeanmartin/spudcode/blob/main/bench/results/spud-s42-review.md) covers false positives and score stability. Treat pilot scores as exploratory.

For one paid OpenRouter attempt per model on each of the two tasks, configure the [provider](./fast-feedback.md) and Docker. Use this command.

~~~sh
node bench/router.js --cli-pair --template --all
~~~

Replace the pair flag with **--password** or **--reader** for a single task. **--suite** includes the two older tasks as well. Use a roster model ID in place of **--all** for one model. Never upload the raw output directory. It may contain model messages, tool arguments and code. The public demo ships only reviewed summaries and filtered events. Real model calls are skipped in CI.

## Running a benchmark

The public demo has a main collection of 130 recorded OpenRouter attempts across four tasks plus the eight Bonsai study recordings. The first 30 compare guided runs with a tool-only baseline. Another 40 pair greeting examples with neutral starters across ten models and two tasks. Filter by **Greeting** or **Neutral**, select a run and choose **Compare** to inspect the matching attempt. Another 20 add project instructions to the neutral templates. Filter by **Skills** and use **Compare neutral starter**. Twenty more try test-first development. The final 20 use adaptive tool batching on the Python pair. These experiments used different harness versions. Compare starters within the paired experiment. Compare tool choices, inspect a failed patch and look at elapsed time. Missing submissions count as zero. The kiosk score measures the data store. Review the starter-file indicators as well. The test report shows whether the project's tests caught a deliberately broken store. An untouched test file can pass without testing the requested features. A single attempt cannot establish which model is best.

For a new run, use **Benchmarks** or `/bench` in the installed sandbox after setup. Choose a model from the active [local or OpenRouter provider](./fast-feedback.md), a challenge, a strategy and a time limit of 1–766 seconds. Each starts a fresh Docker project.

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

## Comparing harness settings

The local process reads these switches when starting a session. Set them before launching the app or cohort script. Analytics separates conditions by configuration. Private recordings preserve the original request when a repair succeeds. Look for **Repaired arguments** in Timeline.

| Environment variable | Default | Experiment |
| --- | --- | --- |
| SPUD_TOOL_MODE | repair | Set strict to require exact arguments. The same tool allowlist, sandbox, project limits and test-first rules apply in both modes. |
| SPUD_CHECK_EVERY | 3 | Set 1 for each changed edit or 0 to disable periodic checks and test-edit probes. The initial complete project, explicit tests and final delivery checks remain. |
| SPUD_HINTS | 1 | Set 0 to disable short hints for recognizable environment errors. |

Check intervals count saved changes. The periodic check waits for the end of a batch. A check taking longer than four seconds raises the interval to at least six for that turn. Two consecutive edits to tests can trigger a separate implementation probe. Test-first projects retain their own red, green and refactor loop. Probes never mark a project verified.

The first comparison changes the three defaults together. To isolate a setting, change one switch at a time and repeat the same model, task, prompt and grading version. Optional type checking remains an experiment. No new type checker or mandatory annotations are required to run these templates.
