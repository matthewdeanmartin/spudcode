# Sprints 56–58 · Project Explorer

**Layout A moved from 179/540 to 288/540.** This compares the same models, menus, files and questions. Across individual attempts, 33 improved, 16 tied and 11 declined. Layout B scored 278/540. It changes paths, values and line offsets within the same app. It is a check on memorization of details. Generalization to other apps is still untested.

On the recording machine, open [Scavenger hunt](https://spudcode.local/#/analytics/hunt) to compare matched cohorts, then choose any score for the original transcript, numbered source and grading evidence. [Public results](spud-s58-hunt.json) include only approved identifiers, grades, costs and counters.

## Results by model

| Model | S53 A | S58 A | A change | S58 B | A paths right | B paths right |
|---|---:|---:|---:|---:|---:|---:|
| liquid/lfm-3-1.7b | 35/54 | 44/54 | +9 | 41/54 | 44 | 42 |
| qwen/qwen3.5-9b | 32/54 | 43/54 | +11 | 42/54 | 48 | 50 |
| ibm-granite/granite-4.2-8b | 53/54 | 43/54 | -10 | 54/54 | 43 | 54 |
| prism-ml/ternary-bonsai-2-9b | 19/54 | 43/54 | +24 | 43/54 | 48 | 50 |
| mistralai/ministral-14b-2512 | 18/54 | 31/54 | +13 | 30/54 | 42 | 47 |
| mistralai/ministral-8b-2512 | 5/54 | 26/54 | +21 | 16/54 | 31 | 28 |
| mistralai/ministral-3b-2512 | 0/54 | 20/54 | +20 | 15/54 | 43 | 21 |
| qwen/qwen3-14b | 10/54 | 19/54 | +9 | 16/54 | 25 | 18 |
| qwen/qwen3-vl-8b-instruct | 5/54 | 13/54 | +8 | 16/54 | 18 | 22 |
| google/gemma-3-12b-it | 2/54 | 6/54 | +4 | 5/54 | 7 | 7 |

Each score is the sum over six tool menus. A file hit needs the correct project-relative paths. The primary grade also requires exact 1-based line numbers. Both references are required for the caller question. The change column compares only matching cells.

## Results by menu

| Menu | S53 A | S58 A | A change | S58 B | Median S53 A | Median S58 A | Median S58 B |
|---|---:|---:|---:|---:|---:|---:|---:|
| hunt-bash | 34/90 | 49/90 | +15 | 41/90 | 34.5 s | 32.2 s | 33.9 s |
| hunt-powershell | 31/90 | 42/90 | +11 | 34/90 | 53.4 s | 42.2 s | 54.6 s |
| hunt-python | 20/90 | 42/90 | +22 | 41/90 | 39.2 s | 53.6 s | 57.2 s |
| hunt-node | 18/90 | 27/90 | +9 | 26/90 | 65.5 s | 74.2 s | 70.0 s |
| hunt-tools | 36/90 | 62/90 | +26 | 71/90 | 17.4 s | 17.9 s | 13.1 s |
| hunt-all | 40/90 | 66/90 | +26 | 65/90 | 34.4 s | 11.6 s | 10.5 s |

## Delivery and overhead

| Cohort | Attempts | Exact | Paths right | Perfect | Replies | Calls | Failed calls | Median time | Reported USD |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| S53 A | 60 | 179 | 287 | 8 | 43 | 743 | 273 | 39.5 s | 0.1090 |
| S58 A | 60 | 288 | 349 | 7 | 58 | 675 | 114 | 36.7 s | 0.1163 |
| S58 B | 60 | 278 | 339 | 12 | 58 | 673 | 138 | 36.6 s | 0.1273 |

The S58 experiment ran from 20:28:23 to 20:53:19 local time on 16 December 2026, 24m 56s including retries. Reported cost including interruptions was $0.2459. Provider usage reports can be incomplete. The main queue used six concurrent slots. The S53 baseline used four. Provider load, response length and contention affect elapsed times.

There were 8 provider interruptions. Only interrupted sessions were eligible for another attempt. The first non-error stop was retained in each cell, including deadlines and empty or truncated outputs. Both layouts produced a score in every cell. The recorded reply count includes partial text. The grader requires a final answer.

* Qwen3 VL 8B hit the eight-minute limit with Node on both layouts. A timeout earns zero for delivery and can reflect provider delays.
* Granite's structured-only layout A attempt returned three consecutive empty answers after six tool calls. The provider reported usage each time. It scored zero. On layout B Granite got every question right in every menu.
* LFM 3 1.7B scored 9/9 using Python on layout A, up from 0/9. Its transcript includes wrong-interpreter guidance twice and two Python line-break hints. On layout B the same model's Node answer was truncated.
* The reserved answer prompt fired in 27 sessions. 19 of them earned points, totaling 71. A citation warning appeared in 27 sessions. Interpreter-specific hints appeared in 41. These counts describe when cues appeared. They cannot isolate their causal effect.
* Comparing failed call counts requires care. Recognizable grep and rg misses now count as successful searches with no matches. Raw exit codes remain in the transcript.

## What the agents chose

| Mixed menu | List | Read | Search | Bash | Python | Node | PowerShell |
|---|---:|---:|---:|---:|---:|---:|---:|
| S58 A | 9 | 65 | 21 | 1 | 0 | 0 | 0 |
| S58 B | 9 | 46 | 20 | 9 | 0 | 0 | 0 |

The previous mixed menu recorded 53 Bash calls and 66 structured requests. For this trial each model got a seeded shuffle of the seven schemas. The reverse order was verified for 10 models on the alternate layout. Because layout, reader design and workflow also changed, this is insufficient evidence to disable a tool or infer an order effect.

## Grading audit

The original parser could swallow the dot in an answer such as 1. ./src/example.py:7. All original recordings remain unchanged. The current parser regraded both studies. All 60 S53 results were identical after regrading. S58 A recorded 278 before correction and S58 B recorded 276. Corrected counts are used throughout the tables.

| Layout | Model | Menu | Recorded | Corrected |
|---|---|---|---:|---:|
| hunt-v1-a | qwen/qwen3-vl-8b-instruct | hunt-bash | 0 | 2 |
| hunt-v1-a | liquid/lfm-3-1.7b | hunt-powershell | 1 | 9 |
| hunt-v1-b | mistralai/ministral-8b-2512 | hunt-bash | 1 | 3 |

## Individual scores

### Layout A

| Model | Bash | PowerShell | Python | Node | Structured | All |
|---|---:|---:|---:|---:|---:|---:|
| liquid/lfm-3-1.7b | 8 | 9 | 9 | 0 | 9 | 9 |
| qwen/qwen3.5-9b | 7 | 8 | 8 | 4 | 8 | 8 |
| ibm-granite/granite-4.2-8b | 9 | 8 | 8 | 9 | 0 | 9 |
| prism-ml/ternary-bonsai-2-9b | 7 | 6 | 7 | 7 | 8 | 8 |
| mistralai/ministral-14b-2512 | 5 | 4 | 5 | 1 | 8 | 8 |
| mistralai/ministral-8b-2512 | 4 | 7 | 2 | 0 | 6 | 7 |
| mistralai/ministral-3b-2512 | 2 | 0 | 2 | 6 | 4 | 6 |
| qwen/qwen3-14b | 5 | 0 | 1 | 0 | 7 | 6 |
| qwen/qwen3-vl-8b-instruct | 2 | 0 | 0 | 0 | 6 | 5 |
| google/gemma-3-12b-it | 0 | 0 | 0 | 0 | 6 | 0 |

### Layout B

| Model | Bash | PowerShell | Python | Node | Structured | All |
|---|---:|---:|---:|---:|---:|---:|
| liquid/lfm-3-1.7b | 7 | 9 | 8 | 0 | 9 | 8 |
| qwen/qwen3.5-9b | 9 | 6 | 9 | 4 | 7 | 7 |
| ibm-granite/granite-4.2-8b | 9 | 9 | 9 | 9 | 9 | 9 |
| prism-ml/ternary-bonsai-2-9b | 5 | 8 | 7 | 8 | 8 | 7 |
| mistralai/ministral-14b-2512 | 5 | 0 | 5 | 3 | 9 | 8 |
| mistralai/ministral-8b-2512 | 3 | 0 | 2 | 2 | 3 | 6 |
| mistralai/ministral-3b-2512 | 3 | 1 | 1 | 0 | 4 | 6 |
| qwen/qwen3-14b | 0 | 0 | 0 | 0 | 9 | 7 |
| qwen/qwen3-vl-8b-instruct | 0 | 1 | 0 | 0 | 8 | 7 |
| google/gemma-3-12b-it | 0 | 0 | 0 | 0 | 5 | 0 |

## Reproduce and interpret

Run **npm run bench:hunt:pair** on tag **spud-s58** with the managed Docker images and a local OpenRouter configuration. Use the current **scripts/hunt-results.cjs** exporter with **--pair REV DIR_A [RETRIES_A] --b DIR_B [RETRIES_B]** to include the parser fix. The layouts use the same nine questions. A model has at most 24 turns, 48 tool calls and eight minutes per pass.

S56 added numbered, ranged and raw reads, file size and line counts, plus literal search with context. S57 added failure-specific hints. S58 added an investigation loop, generic reference checks, a reserved final reply and the mixed-menu order experiment. All three changes were tested together. A useful follow-up would repeat each condition on a different project and independently vary reader formatting, interpreter hints and the investigation loop. Keep the original menus available until those tests establish whether routing helps.
