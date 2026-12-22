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

1. In **Benchmarks → New Benchmark Run**, choose a website challenge and a model. Keep **Automatic · recommended preset** and **Use preset editing mode** for your first run.
2. In **Settings → Harness**, inspect the recommendation. Choose **Customize a copy** to change reasoning effort or include a maximum response. Give the copy a name and choose **Prefer for this model** if you want it applied automatically.
3. On a local server, check the context available to the model. Start below that limit to leave room for input. If the server rejects the request, lower the response ceiling or shorten the prompt. The app does not resize your server's context.
4. For a model that spends its time issuing unnecessary tool calls, try compact tools or whole files on a fixed-file project. A modular website needs file tools. When modifying existing files, try an unguided agent with bounded tools before adding scripts.

Bundled website presets match OpenRouter model IDs. A local GGUF name does not establish that the server supports the same settings. Create a local profile and test it. OpenRouter reasoning effort applies only to hosted requests. If a model repeatedly runs out of output, inspect the recorded token counts before raising the ceiling. A deadline, a failed connection and a length cutoff call for different fixes.

[Build a benchmark for your own use case](./author-benchmarks.md) or [try a repair loop](./browser-projects.md#retry-a-task-with-ralph-loop).

## Try four spreadsheet tasks

Choose **Benchmarks → New Benchmark Run → Office · Data Applets**. Select expense cleanup, a spending cross-tab, a sales regression or a regional dashboard. **Read the task** shows the public example. **Download sample CSV** gives you the same synthetic spreadsheet for manual testing. No external CDN is needed.

Each attempt has up to 18 turns and 32 tool calls. The model starts with a working importer and two download buttons. It sees checks for startup, importing the sample, controls and columns, calculated results, interactive updates and exported files. Three more points come from a different Excel workbook, edge cases and invalid input. Each point is a separate check. The graphing task also compares the plotted values and downloaded chart image. The maximum is 9/9.

## Pick a model for a browser project

Start in Benchmarks → New Benchmark Run. Choose Second Date or an office task, then a provider, model, and output token limit. Use the recommended preset first. Keep the task, model, and limits fixed when comparing settings. Repeat with a fresh project. Report the number of perfect runs and count provider failures separately.

## Token limits and progress

Each run stops after 16,000 output tokens, including thinking. Minutes would favor fast computers: a model that writes 30 tokens a second gets twice the work done of the same model at 15. Tokens treat both the same, and a model that rambles uses up its own allowance. A long time limit remains only to stop a run that hangs. Set **Output token limit** higher for a harder task, or save a limit with your own benchmark in Benchmark Studio. Analytics keeps token-limited runs apart from older time-limited runs.

While a run works, the page shows the grade of the latest save, the checks still failing, the lines changed and the tokens used. The time estimate covers only the current reply, based on its speed and the length of the previous one. Nobody can predict when an app will be finished. In 2,671 saved runs of mixed models, about 1 in 3 recovered after one failed check and about 1 in 6 after three.

SpudCode grades each save for you and never shows those results to the model. If an earlier save scored higher than the final files, open it with **Show the best save**. The recorded score is always for the final files. Live token counts need a local server that supports streaming. Hosted runs update after each reply.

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

New single benchmarks record a Git revision when available, UTC start time, provider, strategy, token limit, guidance and batching settings. The OpenRouter cohort script also writes summary files under the ignored `.smallcode/benchmarks/analytics/` directory. Historical replay data is bundled separately. Earlier personal summaries without build or provider metadata are labeled unknown. A Git revision identifies the committed checkout and cannot distinguish uncommitted edits.

Results group by build, UTC day and settings. To compare repeats on the same day, check **Separate repeat attempts**. Attempt numbers follow start order within each model and challenge. They do not guarantee identical seeds. Otherwise a cell averages scores across attempts and uses median elapsed time. The trend gives each model equal weight. Missing submissions contribute zero. A numeric zero may also come from submitted code that passed nothing. Cancelled, unfinished and failed jobs are excluded. A graded attempt can still have a provider error or hit a deadline. Missing timing and cost data stay blank.

Treat these comparisons as observations. Different tools, prompts, models, network conditions and provider routing can all move the lines. Kiosk evaluates storage behavior only. Estimated Granite seconds, where recorded, use the [same-work projection](./fast-feedback.md).

## Running a benchmark

Use Benchmark Studio for your own contracts. [Read the authoring guide](./author-benchmarks.md). Built-in checks use the browser sandbox and synthetic inputs. Historical runs can refer to retired environments. Keep their scores separate from new runs.

## Compact skills

Use a compact menu for smaller models that keep making unnecessary calls. A project skill can have a Lite guide. [Learn how guidance works](./agents/skills.md).

## Session evidence

Inspect X-ray and the viewer for model requests, tool failures, quoted evidence and changed files. Keep the original grade when continuing a submission. Check a new revision separately.

## Comparing harness settings

Keep the same starting files and use the same provider and model. Compare perfect submissions, regressions and total spend. Report the token limit and turn budget separately.

## Command tools

An unguided scripts session offers short JavaScript probes inside the browser worker. Use saved project operations to change files.

## Project Explorer

Open Files to inspect a saved submission or compare it against a previous revision.

## Tuning profiles

Project execution settings can follow the model settings or select a saved preset. Record preset versions alongside a benchmark.

## Investigating an existing project

Choose Investigate to read the project without changing its files. Ask for evidence with paths and line numbers. Verify the findings before requesting changes.
