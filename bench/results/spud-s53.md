# Sprint 53 · Project Explorer

**Granite 4.2 8B led with 53/54.** It located every requested reference except the end of the largest file on the Bash pass. The smallest model, LFM 3 1.7B, scored 35/54, including perfect Bash, PowerShell and structured-only sessions.

[Open the investigation matrix](https://spudcode.local/#/analytics/hunt) on the recording machine. Select a score for the transcript, numbered investigation files and expected versus reported answers. The [public data](spud-s53-hunt.json) contains counters and grades. Prompts, tool arguments, responses and fixture files remain private to the recordings. The fixture source is in [hunt.js](../hunt.js).

## Experiment

Ten OpenRouter models investigated one small Python parcel app under six tool menus. The same nine questions and layout A were used in every cell. Each question requires a correct project-relative path and 1-based line number. Both call sites must be supplied together. File-only hits are a secondary count using the same number of paths. They do not earn points by themselves. The transcript shows how the model arrived at each citation.

| Model | Bash | PowerShell | Python -c | Node -e | Structured | All | Exact / 54 | File hits | Sum of session times |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| ibm-granite/granite-4.2-8b | 8 | 9 | 9 | 9 | 9 | 9 | 53 | 53 | 1231 s |
| liquid/lfm-3-1.7b | 9 | 9 | 0 | 0 | 9 | 8 | 35 | 36 | 399 s |
| qwen/qwen3.5-9b | 8 | 5 | 0 | 8 | 5 | 6 | 32 | 43 | 339 s |
| prism-ml/ternary-bonsai-2-9b | 1 | 7 | 7 | 0 | 1 | 3 | 19 | 40 | 326 s |
| mistralai/ministral-14b-2512 | 6 | 0 | 2 | 0 | 3 | 7 | 18 | 33 | 177 s |
| qwen/qwen3-14b | 2 | 0 | 2 | 0 | 3 | 3 | 10 | 36 | 243 s |
| mistralai/ministral-8b-2512 | 0 | 0 | 0 | 1 | 3 | 1 | 5 | 20 | 266 s |
| qwen/qwen3-vl-8b-instruct | 0 | 0 | 0 | 0 | 2 | 3 | 5 | 15 | 1233 s |
| google/gemma-3-12b-it | 0 | 1 | 0 | 0 | 1 | 0 | 2 | 11 | 43 s |
| mistralai/ministral-3b-2512 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 198 s |

| Menu | Runs | Exact | File hits | Replies | Perfect | Median | Calls | Failed calls | Repeated requests | Reported USD |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| hunt-bash | 10 | 34 | 47 | 7 | 1 | 34.5 s | 126 | 37 | 6 | 0.01380 |
| hunt-powershell | 10 | 31 | 49 | 7 | 2 | 53.4 s | 149 | 69 | 7 | 0.02497 |
| hunt-python | 10 | 20 | 33 | 6 | 1 | 39.2 s | 122 | 71 | 7 | 0.01898 |
| hunt-node | 10 | 18 | 19 | 5 | 1 | 65.5 s | 124 | 84 | 5 | 0.02465 |
| hunt-tools | 10 | 36 | 71 | 9 | 2 | 17.4 s | 103 | 0 | 2 | 0.01109 |
| hunt-all | 10 | 40 | 68 | 9 | 1 | 34.4 s | 119 | 12 | 6 | 0.01548 |

The first pass used four concurrent slots. The experiment ran from 19:49:13 to 20:11:25 local time on 16 December 2026, including provider retries. A session could run for eight minutes, 24 turns and 48 tool calls. The 60 graded sessions made 743 tool calls and earned 179/540 exact points. Their reported usage cost was $0.10897. The cost including interrupted attempts was $0.11922. Provider usage can be incomplete.

Only provider failures were eligible for a fresh attempt. Eight rate limits and two provider timeouts interrupted 10 attempts. These recordings are excluded, with the first non-error outcome retained per cell. Qwen3 VL 8B hit the eight-minute deadline twice, once with Bash and once with Node, without receiving a usable response. Those count as zero for delivery. They tell us little about its proficiency. The sample includes one problem and one scored attempt per menu and model, with possible effects from tool order, provider variability and field formatting.

## What happened

* **Freedom of choice.** All tools earned 40/90, structured readers alone 36/90. Four models scored higher with the full menu, three tied and three scored lower. Bots chose Bash 53 times, read_file 49 times, list_files 9 times and search 8 times. None chose a dedicated Python, PowerShell or Node tool in the mixed menu.
* **Reading and citation.** All 103 structured-only calls returned successfully. Models located the right paths on 71 questions and cited the exact lines on 36. In 35 cases they had the paths but missed line evidence. Some counted the guard or the definition instead of the call. Blank lines were easy to miss.
* **Command confusion.** 62 failed Python calls and 56 failed Node calls contained SyntaxError. Bots sent shell commands to language runtimes, wrapped Python inside another python3 -c and wrote compound statements after semicolons. These are call counts, so one struggling model can dominate.
* **Search results.** 22 Bash failures involving grep reported exit 1 with no diagnostic. A negative match is useful information. A nonrecursive search on a directory produced an explicit error. Exit status alone obscures this distinction.
* **Running out of turns.** 10 sessions used all turns. A tool can succeed many times while the model fails to deliver an answer.

## Next experiments, in order

1. Offer a numbered read with optional start and end, plus file size and line count in listings. Keep plain source available for exact patches. Compare these against the original three readers on both fixture layouts.
2. Give a short, interpreter-specific correction after a syntax mismatch. For example, the Python tool accepts multiline source directly. Preserve the raw failed request and let the model retry. Avoid silent interpreter switching or preloaded globals.
3. Distinguish no matches, usage errors and genuine failures for recognizable search commands. Preserve exit codes and avoid guessing for arbitrary pipelines.
4. Reserve a final response turn and give an earlier reminder when searches repeat without new evidence. Measure whether the improvement comes from more submitted answers or better evidence.
5. Randomize tool order in the mixed menu. Cross-check the best profile on an unrelated project before enabling family preferences. Execution success alone cannot establish safe behavior.

## Reproduction

Use tag **spud-s53** for the experiment. Run **npm run bench:hunt** with the managed images and local OpenRouter configuration. The archived rubric is hunt-v1-a. The alternate layout uses **node bench/router.js --hunt --all --variant=b**. The private source directories are provided explicitly to **node scripts/hunt-results.cjs** after the full benchmark revision, in chronological order. The exporter regrades answers and rejects duplicate graded cells.
