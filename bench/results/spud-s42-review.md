# Do the two Python tasks measure useful differences?

Keep both tasks and revise the graders before multiplying project types or harness strategies. The [pilot results](spud-s42.md) use the original scoring rules throughout. These runs tested the complete agent and harness. Tool confusion, provider failures and program defects can look alike in a leaderboard.

## Difficulty

| Task | Attempts | Submitted | Perfect | Mean of 10 attempts | Mean of submissions |
| --- | ---: | ---: | ---: | ---: | ---: |
| Password | 10 | 9 | 1 | 4.5 / 9 | 5.0 / 9 |
| Reader | 10 | 6 | 2 | 3.5 / 9 | 5.83 / 9 |

Both questions yielded partial credit and perfect scores. Only two of nine submitted generators handled exclusions leaving a single available symbol. Three of six submitted readers reloaded a named bookmark, and two displayed the page while saving. Four reader attempts produced no submission. With this small sample the difference in overall scores is poor evidence that the reader is harder to implement.

The 20 attempts took 21 minutes 24 seconds from first launch to final result, including time spent switching queues. Median session time was 69.5 seconds. The first queue also completed three older tasks and was stopped with four jobs in flight when the pilot scope was confirmed. Only completed attempts on the new pair are included. The three unrelated completions reported about $0.006 extra. Interrupted calls may also have incurred costs. The historical columns use only the previously published data.

## Three checks on the benchmark

1. Each reference program scored 9/9 in Docker. Each deliberately damaged version scored 7/9. A program that only exits with an error scored zero. Run `node containers/smoke-cli.js` to repeat these checks.
2. A reader that prints junk without options and rejects every option scored **3/9** for invalid page, invalid size and unknown bookmark. A generator that prints a fixed string and rejects all options scored **4/9** for default policy plus three rejections. Run `node scripts/pilot-regrade.cjs` to reproduce these controls. A low score alone is weak evidence of working behavior.
3. Regrading unchanged programs separates randomness in the grader from sampling a new solution. We counted the original grade once, then ran four extra Docker grades for each password submission and one extra for each reader. Eight of nine generators and all six submitted readers produced the same pass pattern on every grade. Pass the private directories to `node scripts/pilot-regrade.cjs` to run this audit without model calls.

## What the traces show

* Granite 4.2 8B finished both programs correctly. The reader session stalled after trying to create test.txt with shell redirection and use it in a subsequent command. Each command has a fresh snapshot. The starter's test file stayed unchanged. The harness could explain this at the moment a later command fails to find a file created by an earlier shell call. The task score and the agent's stopping reason answer different questions.
* Qwen 3.5 9B's reader stored and reloaded the page but returned before displaying it on save. Its generator tried to choose distinct positions even when the password was longer than the character pool. The default policy passed three out of five grades of the same program. Its total fluctuated between 1 and 2.
* Qwen3 14B's generator selected one character per class before checking whether those picks fit the requested length. It produced three characters for a two-character request with three required classes.
* Ministral 14B was the historical leader at 87/108. Its generator rejected valid lengths larger than the alphabet. Its reader repeatedly received “Missing string content” from the write tool. The batch recorder retained the target path and error but omitted the raw arguments, so we cannot tell which field the provider returned. Future private batch runs retain them. The 8B reader received a provider error before any file edit. The 3B reader stripped indentation and saved by filename in the working directory.
* Qwen3 14B's reader scored 9/9 even though the final response was truncated. Qwen3 VL hit the 766-second reader deadline without a tool call. Its generator received a provider rate limit after writing a submission, which passed six checks.
* Gemma 3 12B made no tool calls for either task. The two missing submissions say little about the difficulty of the programs.

## Next calibration

* Pair each invalid input with a successful call using the same option. For an unknown bookmark, first demonstrate loading a known bookmark. Give an explicit breakdown of functional behavior and rejection checks.
* Tell the model that password characters may repeat. Use several samples per valid policy, including a constrained policy in which a repeat is necessary. Separate variation from the default-policy check. A few distinct samples cannot establish suitability for real credentials.
* Use separate reader examples for absolute numbering and whitespace preservation. The current examples combine requirements, so one formatting mistake can mask correct paging. Keep the cross-process bookmark check.
* Keep the same solutions frozen while comparing grader versions. If those controls behave correctly, rerun a small selection of models with a versioned prompt before expanding the matrix. Do not use the old and new rubrics interchangeably.
