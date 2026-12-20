# Benchmarks

[Design your own evaluation](./author-benchmarks.md) or [compare local tool menus](./advanced.md).

## Choose a model and settings

Start with the job. For confidential work, use an approved local model. For hosted tests, use synthetic files and check the provider's data policy. Use the same little task on your actual machine before committing to a large project. A hosted timing tells you little about how fast a quantized model runs on your laptop.

These are starting points for websites. The response limit is **per model reply**, including reasoning where the provider counts it. The model also needs room in its context for the prompt, tools and files.

| Tier and model | Start with | Hosted website preset |
| --- | --- | --- |
| 1–3B · Liquid LFM3 1.7B | One small function or change at a time | Standard tools, 8,192 tokens |
| 3B · Ministral 3B | Small fixed-file projects | Whole files, 8,192 tokens |
| 8–14B · Ministral 8B or 14B | Guided checks on a small website | Compact tools, 8,192 tokens |
| 14B · Qwen3 14B | A short, explicit specification with examples | Whole files, 16,384 tokens, low effort |
| 35B · Qwen4 35B-A3B | More involved state and multi-file edits | Standard tools, 16,384 tokens, low effort |
| Hosted · Mistral 5 Nano, Haiku 5.5, DeepSeek V4.1 Flash or GLM 5.3 Flash | Compare from-scratch apps and repairs | Standard tools, 16,384 tokens, low effort |
| Hosted · GPT-6 Luna | Try the same tasks with provider-managed reasoning | Standard tools, 16,384 tokens, default effort |

**My first hosted pick is Mistral 5 Nano.** It passed all nine submissions in a small test of three apps and three workflows for about $0.015 total. Qwen4 35B cost about the same and passed four. Haiku and DeepSeek each passed nine for about $0.030. Prices and quality vary. Repeat the comparison on the work you want to do.

### Apply a preset

1. In **Benchmarks → New benchmark**, choose a website challenge and a model. Keep **Automatic · recommended preset** and **Use preset editing mode** for your first run.
2. In **Settings → Harness**, inspect the recommendation. Choose **Customize a copy** to change reasoning effort or include a maximum response. Give the copy a name and choose **Prefer for this model** if you want it applied automatically.
3. On a local server, check the context available to the model. Start below that limit to leave room for input. If the server rejects the request, lower the response ceiling or shorten the prompt. The app does not resize your server's context.
4. For a model that spends its time issuing unnecessary tool calls, try compact tools or whole files on a fixed-file project. A modular website needs file tools. When modifying existing files, try an unguided agent with bounded tools before adding scripts.

Bundled website presets match OpenRouter model IDs. A local GGUF name does not establish that the server supports the same settings. Create a local profile and test it. OpenRouter reasoning effort applies only to hosted requests. If a model repeatedly runs out of output, inspect the recorded token counts before raising the ceiling. A deadline, a failed connection and a length cutoff call for different fixes.

[Build a benchmark for your own use case](./author-benchmarks.md) or [try a repair loop](./browser-projects.md#retry-a-task-with-ralph-loop).

## Try four spreadsheet tasks

Choose **Benchmarks → New benchmark → Office · Data Applets**. Select expense cleanup, a spending cross-tab, a sales regression or a regional dashboard. **Read the task** shows the public example. **Download sample CSV** gives you the same synthetic spreadsheet for manual testing. No Docker or external CDN is needed.

Each attempt has up to 18 turns and 32 tool calls. The model starts with a working importer and two download buttons. It sees checks for startup, importing the sample, controls and columns, calculated results, interactive updates and exported files. Three more points come from a different Excel workbook, edge cases and invalid input. Each point is a separate check. The graphing task also compares the plotted values and downloaded chart image. The maximum is 9/9.

## Pick a model for a browser project

Open **Benchmarks → New benchmark** from the installed Docker or Edit only workspace.
Choose a challenge, then its project type. The four original challenges
retain their Docker contracts and strategies. Browser equivalents use
the same Session loop with template-specific file tools and public examples.
The meeting calculator also offers a Docker Python function, a complete
HTML form and a WebAssembly text module.

1. Start a fresh attempt with **File tools and checks**. Repeat with
   **File tools, checks and Bash**. Keep the model, project type and time
   limit fixed. Each trial has eight model turns and sixteen tool calls.
   Browser projects also offer **Bash with browser Python and JS probes**.
   This adds the editor's limited interpreter commands to the second
   menu. It has a separate score column when used.
2. Filter **Benchmark history** by recorded challenge. Compare the columns
   for each model. A score links to a best attempt. Check the recording to
   see whether the model actually called Bash.
3. Download one or more browser projects, then open each JSON file in
   [the browser editor](browser-projects.md). Downloads are independent
   copies. Changes do not alter the original grade.

Browser benchmark automation requires installed Chrome or Edge. Use
`SPUD_CHROMIUM=msedge` to select Edge. The installed harness coordinates
attempts and grades their outputs. Generated commands and code run inside
the browser. The interactive browser editor instead runs its whole agent
loop in the tab. Run `npm run test:applets` for a scripted local test with
no paid requests.

The private grader evaluates behavior on nine unseen cases. Browser reader
bookmarks and kiosk posts are explicit state exchanged as data. Second Date
uses input and output strings. The password generator checks character
policy and variation. Passing does not establish cryptographic strength.
Compare within one contract. A browser logic score and a CLI score cover
different interfaces.

## Inspecting generated forms

Choose **Meeting calculator → Meeting form**. Compare file tools alone,
layout inspection, and layout inspection with screenshots. The last option
requires a model supporting both tools and images. Each inspection sends
two pictures of the generated form to the selected provider. Image charges
may apply. The recording retains text feedback and the attachment count.
The functional score still covers nine private cases.

## Analytics

Choose **Data** or a dataset name in the catalog before exploring reports.
Each row summarizes coverage, provider, dates, conditions and recording
availability. Sources and campaigns overlap. **All available results**
deduplicates linked copies. **Published** is the historical benchmark series.
New campaigns appear independently of that frozen series.

Use **Condition** to hold the build and settings fixed. **Attempts** offers
all observations, latest, or best by model, provider, task and grader.
Choose **Model frontier → Plot** for individual attempts or model means.
In **Combined frontier**, compare the number of complete models for each
challenge set. An incomplete entry remains in the table. Zoom can move
points outside the visible range. Across-condition comparisons may mix tool
menus, budgets and grading versions.

Enter a **Campaign** name on the benchmark form to group future attempts.
Reusing a name groups the results. Archived browser trials have an unknown
revision because the original files did not record it.

Open **Analytics** in the main navigation. The page uses benchmark summaries, separate from project sessions. The published data contains the 130 replays plus ten [earlier Second Date grades](https://github.com/matthewdeanmartin/spudcode/blob/main/bench/results/spud-s6.md). The baseline pairs sprint 6 for Second Date with sprint 7 for Kiosk. The sprint 22 greeting and neutral variants used the same harness with different starter files.

| Report | How to use it |
| --- | --- |
| Harness trends | Follow the mean number of passing checks for each app. Select one model or keep the same models across stages. Matching is per challenge. |
| Model frontier | Choose a challenge and harness. Select a point to inspect a model. A model qualifies when no other measured model is faster with at least the same score, or scores higher in the same time. A timed submission is required. |
| Compare runs | Choose two conditions. The summary weighs matched models equally. Green indicates more checks or less time. Red indicates fewer checks or more time. Swap the direction to reverse the comparison. |
| Cross-tabs | Compare models by harness or challenge, or count stop reasons by harness. Sort on a column and select score, speed, cost, tool usage or another measure. |
| Challenge scores | Rank the two Python tasks out of 18. Compare with earlier Second Date and Kiosk means, or select one earlier condition. Check pass rates show all attempts and submitted programs separately. |

### Open a benchmark session

Choose a dataset in **Analytics**, then **Recordings**, and filter by challenge and model, or select an attempt under **Benchmarks**. Choose **View recording**. The installed app also finds local batches in the managed benchmark directory. A private recording can include the task, tool arguments, full replies, failed checks, starter files and final code. The Benchmark tab keeps the independent grade separate from the agent's stop reason. Use Timeline, Files and Failures to investigate, then download the interactive replay or report. For runnable submissions, filter **Recording detail** to **With final artifacts**. Choose **Open artifact** to try or export the saved submission without rerunning the model. You can also open a raw batch JSON from Session Viewer. Public replays omit private data. Earlier runs with no recording show scores only.

### Bonsai study

Choose **Analytics → Data → Bonsai study → Recordings**. This separate collection contains eight attempts, one per task before and after the sprint 47 harness changes. Select a row to read the diagnosis and inspect the grade. The installed app can pair it with the raw trace when available. The two Python pair tasks use the calibrated v2 grader for both conditions. Opening the earlier private reader recording shows its original v1 transcript and a note explaining the rescored result.

The total went from 10/36 to 9/36. Kiosk went from zero to nine and Password did the opposite. The model saved the working Kiosk store before receiving the new advice, and no calls triggered automatic normalization in the second batch. This comparison cannot establish that the changes improved or reduced capability. [Read the evidence](https://github.com/matthewdeanmartin/spudcode/blob/main/bench/results/bonsai-s45.md).

### Adding your runs

In the installed app, run a benchmark and choose **Analytics → Refresh**. Use **Data** to switch between published results and your own results by provider. Once you have OpenRouter runs you can also compare those with the published series. Only summaries ever feed the charts. **Export data CSV** saves the selection after Condition and Attempts, including attempts outside the current chart filters. Local model identifiers may include machine paths. Review before sharing.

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

In an installed template project, open the project name and choose **Instructions** to inspect and enable the short project instructions for subsequent turns. The project remembers your choice. Set `SPUD_TEACH=1` before launch to opt in by default. Session Projects have no project skill. Debugging and test-driven development guides load on demand via `use_skill`.

For a repeatable OpenRouter test outside CI, run `node bench/router.js --template --teach --all` or add `--kiosk` before `--template`. This requires Docker and the existing provider configuration. Model requests incur charges.

## Test-first experiment

[Model scores, stop reasons and phase counts](https://github.com/matthewdeanmartin/spudcode/blob/main/bench/results/spud-s28.md)

The last 20 recordings use **TDD** with automatic skills disabled. Select **Recorded strategy → TDD** to compare these with the neutral starter. The phase named **green** means an assertion failed and the bot can implement. **Refactor** means the checks passed. A high independent score can coexist with a stalled session. The grader evaluates submitted files after the turn ends.

## Session evidence

[Read the investigation into Kiosk's 25-point drop](./kiosk-review.md). To explore local runs select **Benchmark X-ray**. Use **Import trace** for a saved run JSON. No upload is required. Search for an error, filter by event type and expand the matching rows. Historical private runs may have only tool summaries. The public demo includes only filtered replays.

## Comparing harness settings

The local process reads these switches when starting a session. Set them before launching the app or cohort script. Analytics separates conditions by configuration. Private recordings preserve the original request when a repair succeeds. Look for **Repaired arguments** in Timeline.

| Environment variable | Default | Experiment |
| --- | --- | --- |
| SPUD_TOOL_MODE | repair | Set strict to require exact arguments. The same tool allowlist, sandbox, project limits and test-first rules apply in both modes. |
| SPUD_CHECK_EVERY | 3 | Set 1 for each changed edit or 0 to disable periodic checks and test-edit probes. The initial complete project, explicit tests and final delivery checks remain. |
| SPUD_HINTS | 1 | Set 0 to disable short hints for recognizable environment errors. |

Check intervals count saved changes. The periodic check waits for the end of a batch. A check taking longer than four seconds raises the interval to at least six for that turn. Two consecutive edits to tests can trigger a separate implementation probe. Test-first projects retain their own red, green and refactor loop. Probes never mark a project verified.

The first comparison changes the three defaults together. To isolate a setting, change one switch at a time and repeat the same model, task, prompt and grading version. Optional type checking remains an experiment. No new type checker or mandatory annotations are required to run these templates.

## Command tools

Open **Settings → Harness** on the installed site or type `/shell` in the CLI. A selection lasts for this server or CLI process. New projects and background jobs inherit it. A project benchmark has a separate selector so you can compare the same challenge with different tools. The four shell benchmarks always use the assigned interpreter.

| Selection or SPUD_SHELL value | Tool offered | Execution |
|---|---|---|
| `auto` | Bash except in PowerShell projects | PowerShell projects get PowerShell |
| `bash` | `bash` | Bash with profiles disabled |
| `powershell` | `powershell` | PowerShell 7 in the Linux automation image |
| `python_c` | `python_c` | Python 3 with `-B -c` |
| `node_e` | `node_e` | Node.js with `-e` |
| `all` | All four tools | The model chooses for each call |

The model supplies raw code as `command` with optional text `stdin`. The runner passes code directly to the selected interpreter as one argument. There is no nested Bash quoting for Python, Node or PowerShell. The working directory is a fresh `/tmp/project` snapshot. Both `python` and `python3` run Python 3. Each call starts over. Save lasting edits with a file tool.

These settings change the command menu. File and project tools, including the project's own test runner, remain available. Interpreters can start other processes inside Docker. No command tool runs on the Windows host. Linux PowerShell cannot validate Windows-only modules or corporate execution policies.

Standalone Bash requests for `list_files`, `read_file PATH`, `memory_load`, `run_tests` and `run_gate tests` can use their corresponding harness tools. A simple `node:test` invocation becomes `node --test`. The result identifies the redirect. Common offline install commands get an immediate explanation before a worker launches. This is a heuristic for ordinary mistakes. Docker still enforces isolation.

### Four matched benchmarks

In `shell-v2`, the assigned interpreter runs trials. A match on the first public ledger triggers a second check with different data in a fresh worker. Identical output prompts a warning about fixture setup. The model calls `submit({"command":"..."})` with raw code in the same language. A submission runs both checks if the first passes. The last submission that completes public checking replaces earlier submissions, even on a mismatch. Trials, preflight rejections and final prose leave it unchanged. Without a submission the recording has no score. Historical `shell-v1` runs graded the last executed snippet.

A fresh worker runs the submitted snippet on each of nine unseen files. The grader compares output and exit status, with one optional trailing newline and CRLF normalization. Tests cover grouping, filtering, ordering, signed amounts, blank lines and zero totals. A silent program that exits successfully can score one point for the empty result.

Open **Analytics → Shell benchmarks** to compare scores, time and recordings. Each row groups one model, provider and build. Times beside scores end at the model's stop. The CSV also includes `wallMs` with independent grading. The sample check helps the bot debug. A sample match does not count toward the score. Compare the same file task across tools before drawing conclusions about routing. PowerShell startup, model response time, command attempts and Docker contention all affect elapsed time.

For the installed app, rebuild both managed images after upgrading. These commands use the existing local OpenRouter configuration. CI skips real-provider runs.

```sh
npm run images
npm run bench:shells
node bench/router.js --shell-powershell ibm-granite/granite-4.2-8b
node bench/router.js --reader --template --shell=python_c ibm-granite/granite-4.2-8b
```

Individual selectors are `--shell-bash`, `--shell-powershell`, `--shell-python` and `--shell-node`. The existing `--suite` still runs the four application tasks. Use `node containers/smoke-shells.js` for an offline check with four reference solutions. The Pages demo includes only scores, timing, tool counts and build metadata for these challenges.

## Project Explorer

Under **Benchmarks**, select a Hunt challenge. All six menus investigate the same unfamiliar parcel app. The model can use Bash, PowerShell, Python, Node, three structured readers, or all seven tools. The question sheet and worker contain no answer key. The last reply supplies nine numbered answers with project-relative paths and 1-based line numbers. Both direct callers must be present for that question. Duplicate question numbers receive no credit. Unanswered questions receive zero. Inspect the answers, independent checks and numbered investigation files in the session viewer.

**Analytics → Scavenger hunt** compares matched runs. See the Sprint 53 study in `bench/results/spud-s53.md` for the first scores. Keep fixture layouts separate. Use the same layout for every menu in a comparison. One probe per model and menu offers exploratory evidence. The test measures navigation, interpretation, line counting and following the output format together. Interpreter separation uses tool schemas and a check for obvious delegation. Docker remains the isolation boundary.

Run all 60 from the installed checkout with `npm run bench:hunt`. Pick one menu with `node bench/router.js --hunt-tools ibm-granite/granite-4.2-8b`. Append `--variant=b` to rotate paths, values and line positions. Other selectors are `--hunt-bash`, `--hunt-powershell`, `--hunt-python`, `--hunt-node` and `--hunt-all`. The existing ledger and application suites remain independently runnable.

## Tuning profiles

Use **Settings → Model tuning** for sampling and **Settings → Harness** for tools, hints, argument repair, periodic checks and batching. Choose **New profile** in either section. The two selections are independent. Older combined profiles remain available for benchmarks and you can copy either part into a new profile. Switch with **Active profile**. The next turn uses the selected settings in every connected tab, including new projects and detached jobs launched after the change. Jobs already running retain their settings. The local file `~/.spudcode/tuning.json` stores profiles and preferences. No provider credentials are saved in profiles. Startup defaults restore the launch settings.

**Prefer for this family and size** automatically applies a profile when selecting another recognized model in that group. The ranges are below 4B, 4B through 8B, above 8B through 16B, and above 16B. Names without an explicit, unambiguous family and parameter count require manual selection. Version, provider, date and quantization do not select separate profiles. The model identifier is still recorded with each session.

Leave sampling fields blank to use provider defaults. Temperature, top p and maximum response tokens go to both providers. The response limit applies per call and may include reasoning tokens. Higher limits leave room for complete edits and can increase costs and latency. In Harness you can set OpenRouter reasoning effort on models that support it. Use the provider default if unsure. Top k, min p and seed are local requests and server support varies. Profiles do not restart llama.cpp or control GPU allocation. Choose a supported strategy under **Settings → Workflows**. Template guidance and additional instructions belong to the project.

For Bash and Python together use the profile checkboxes or `/shell bash,python_c`. With `/shell tools` the command interpreters and direct file runner disappear. File tools and test gates remain. Tests still execute untrusted code in Docker. No menu is a host security boundary. Directory changes and temporary files last for a single invocation.

On the benchmark form choose a provider and model independently of Workspace. For non-applet challenges you can select sampling and harness profiles separately. Automatic selection uses the recommended preset for the benchmark model and target. You can select Startup defaults for a control run, or specify a profile and editing mode. Website recommendations are provisional when only a few calibration tasks have run. Explicit benchmark choices take priority. A hunt or ledger task always keeps its assigned tool menu. Application tasks inherit the selected profile's command tools. Comparison campaigns may fix the editing method and tool access to keep the experiment comparable.

Review the recording for reported output tokens, reasoning tokens and length cutoffs. A length finish can come from an output or context limit. Missing usage is unknown. A network interruption, provider failure, cancellation or deadline is recorded separately. In guided browser websites a reply that spends at least 90% of its output on reasoning can trigger low effort on the existing retry if no effort was explicitly requested.

## Investigating an existing project

In a project session choose **Workflow → Investigate** or use **/strategy investigate**. The agent can inspect the current snapshot with the configured readers and interpreters. The workflow hides editing commands and skips automatic test gates. An interpreter still executes code inside a disposable container. Select **Structured tools only** to investigate without interpreter access. Switch back to **Guided checks** or **Test first** to make changes.

* **list_files** includes sizes in UTF-8 bytes and counts lines including blank lines.
* **read_file** numbers lines from one. Optional start and end are inclusive. Set raw to true for exact patch text with original line endings. A large numbered response can suggest a continuation.
* **search** returns literal matches and one surrounding line on either side. Set context to 0 for matches alone or up to 3 for additional lines. A colon follows a matching line number. Adjacent lines have a dash.
* On a failed interpreter call, runtime hints can explain wrong-language syntax or Python line breaks. The request and diagnostic remain visible in X-ray. A recognizable plain grep or rg miss keeps exit 1 and reports no matches. Compound commands and diagnostic errors retain ordinary failure handling.

The investigation loop asks for a different approach after repeated output or failed probes. It checks impossible file or line citations once. It can request a final report early on a stall and reserves the last model turn for a text reply. The deadline still applies. This check cannot establish whether a line supports a claim.

### Paired trial

Use **npm run bench:hunt:pair** for two layouts × six tool menus × ten models on the installed OpenRouter configuration. Only run it when you intend to make paid requests. Each layout has its own output directory. The two runs of the mixed menu use opposite orders from a reproducible per-model shuffle. The fixture changes at the same time as tool order, so this trial cannot isolate the effect of position. No interpreter is silently substituted.

The trial uses six concurrent slots. The deadline is 480 seconds for each session including any rate-limit waits. A 429 can retry the same pending request after 5, 15 and 30 seconds. Provider failures remain in the private archive. **Analytics → Scavenger hunt** lets you select a cohort and compare matching models on the same layout. Multiple runs of a model and menu are averaged before comparison. File hits remain a diagnostic. Only exact references earn points.
