# Browser refocus · 5 of 5 rounds

23 perfect submissions among 75 graded. 35 ungraded. OpenRouter reported $0.0652966 across 341 requests. 0 independent rechecks differed or failed.

Every round starts fresh. The same seven models get Second Date in Guided and unguided bounded modes. Qwen4 and Mistral Nano also get Stock Cart and an invoice repair with two equal-budget routes. One route edits twice. The other reviews the broken source before one edit. Only the public example feeds back. The invoice experiment uses direct source responses. All generated code runs inside the browser sandbox.

The reduced design keeps the full reservation under $5. It omits live workflow and state comparisons. The [manifest](manifest.json) freezes the model presets from earlier calibration, five shuffles and source hashes. Limits are five requests per date run, six for Stock Cart, two for invoices, 48,000 serialized input bytes per request and 180 seconds per submission. Prices use [OpenRouter’s model catalog](https://openrouter.ai/api/v1/models). These are hosted measurements. Cache token counts were unavailable.

| Model | Task | Mode | Perfect | Graded | Ungraded | USD | USD per perfect | Flips |
|---|---|---|---:|---:|---:|---:|---:|---:|
| liquid/lfm-3-1.7b | date | guided | 0 | 5 | 0 | 0.0149694 | — | 0 |
| liquid/lfm-3-1.7b | date | agent | 0 | 5 | 0 | 0.0107284 | — | 0 |
| mistralai/ministral-3b-2512 | date | guided | 0 | 4 | 1 | 0.0006459 | — | 0 |
| mistralai/ministral-3b-2512 | date | agent | 0 | 5 | 0 | 0.0009765 | — | 0 |
| mistralai/ministral-8b-2512 | date | guided | 0 | 5 | 0 | 0.0024645 | — | 0 |
| mistralai/ministral-8b-2512 | date | agent | 0 | 5 | 0 | 0.0016095 | — | 0 |
| qwen/qwen3-14b | date | guided | 0 | 3 | 2 | 0.0072177 | — | 0 |
| qwen/qwen3-14b | date | agent | 0 | 3 | 2 | 0.0064706 | — | 0 |
| openai/gpt-6-luna | date | guided | 1 | 5 | 0 | 0.0035783 | 0.0035783 | 2 |
| openai/gpt-6-luna | date | agent | 1 | 5 | 0 | 0.0041320 | 0.0041320 | 2 |
| qwen/qwen4-35b-a3b | date | guided | 0 | 5 | 0 | 0.0013052 | — | 0 |
| qwen/qwen4-35b-a3b | date | agent | 2 | 5 | 0 | 0.0015516 | 0.0007758 | 1 |
| qwen/qwen4-35b-a3b | stock | guided | 5 | 5 | 0 | 0.0020498 | 0.0004100 | 0 |
| qwen/qwen4-35b-a3b | stock | agent | 5 | 5 | 0 | 0.0036889 | 0.0007378 | 0 |
| qwen/qwen4-35b-a3b | repair | repair | 5 | 5 | 0 | 0.0016605 | 0.0003321 | 0 |
| qwen/qwen4-35b-a3b | repair | review | 4 | 5 | 0 | 0.0022481 | 0.0005620 | 2 |
| mistralai/mistral-5-nano | date | guided | 0 | 0 | 5 | 0.0000000 | — | 0 |
| mistralai/mistral-5-nano | date | agent | 0 | 0 | 5 | 0.0000000 | — | 0 |
| mistralai/mistral-5-nano | stock | guided | 0 | 0 | 5 | 0.0000000 | — | 0 |
| mistralai/mistral-5-nano | stock | agent | 0 | 0 | 5 | 0.0000000 | — | 0 |
| mistralai/mistral-5-nano | repair | repair | 0 | 0 | 5 | 0.0000000 | — | 0 |
| mistralai/mistral-5-nano | repair | review | 0 | 0 | 5 | 0.0000000 | — | 0 |

Flips count perfect versus imperfect outcomes that changed between adjacent graded rounds. [Detailed scores](runs.csv) preserve original and rechecked results. Round files include synthetic source snapshots, provider status, public steps and review notes.

## Most frequent misses

- malformed guesses · 43
- early EOF · 33
- complements · 15
- substitutes · 15
- negative best and stop · 15
- budget and signs · 14
- squared terms · 11
- below minus one · 10

## Incomplete cells

- Round 1 · 3-date-guided · The operation was aborted due to timeout
- Round 1 · 6-date-guided · 404
- Round 1 · 6-date-agent · 404
- Round 1 · 6-stock-guided · 404
- Round 1 · 6-stock-agent · 404
- Round 1 · 6-repair-repair · OpenRouter failure 404 code 404
- Round 1 · 6-repair-review · OpenRouter failure 404 code 404
- Round 2 · 3-date-guided · The operation was aborted due to timeout
- Round 2 · 6-date-guided · 404
- Round 2 · 6-date-agent · 404
- Round 2 · 6-stock-guided · 404
- Round 2 · 6-stock-agent · 404
- Round 2 · 6-repair-repair · OpenRouter failure 404 code 404
- Round 2 · 6-repair-review · OpenRouter failure 404 code 404
- Round 3 · 6-date-guided · 404
- Round 3 · 6-date-agent · 404
- Round 3 · 6-stock-guided · 404
- Round 3 · 6-stock-agent · 404
- Round 3 · 6-repair-repair · OpenRouter failure 404 code 404
- Round 3 · 6-repair-review · OpenRouter failure 404 code 404
- Round 4 · 3-date-agent · The operation was aborted due to timeout
- Round 4 · 6-date-guided · 404
- Round 4 · 6-date-agent · 404
- Round 4 · 6-stock-guided · 404
- Round 4 · 6-stock-agent · 404
- Round 4 · 6-repair-repair · OpenRouter failure 404 code 404
- Round 4 · 6-repair-review · OpenRouter failure 404 code 404
- Round 5 · 1-date-guided · page.evaluate: Error: Identifier 'a' has already been declared
    at finish (<anonymous>:32:25)
    at port1.onmessage (<anonymous>:12:57)
- Round 5 · 3-date-agent · The operation was aborted due to timeout
- Round 5 · 6-date-guided · 404
- Round 5 · 6-date-agent · 404
- Round 5 · 6-stock-guided · 404
- Round 5 · 6-stock-agent · 404
- Round 5 · 6-repair-repair · OpenRouter failure 404 code 404
- Round 5 · 6-repair-review · OpenRouter failure 404 code 404

## Supplement and receipts

Nano received HTTP 404 at the catalog price ceiling on all 30 main submissions. A [separate series](nano-zdr.json) quoted the [Mistral zero-data-retention route](https://openrouter.ai/api/v1/models/mistralai/mistral-5-nano/endpoints) and repeated all five rounds. It reached 25/30 perfect submissions, with 0 replay discrepancies. [Scores](nano-zdr.csv) and [artifacts](nano-zdr-results.json) stay separate from the frozen comparison.

Across both series, confirmed charges total $0.0789267. Four interrupted Qwen3 requests lacked final receipts. Holding $0.0618086 for them at the full frozen request ceiling brings the combined accounting bound to $0.1407353 of $5. The exact interrupted charges are unknown.

## What failed

- Second Date was sensitive to whitespace. Many submissions ignored a blank line between guesses or treated the terminating newline as an extra guess. These are different contract decisions. The next prompt version separates them. The frozen grades stay unchanged.
- One round-five Ministral 3B submission declared the same variable twice. The worker rejected it before running any check. Treat this ungraded cell as broken code. Four other ungraded cells timed out. The remaining 30 are Nano routing failures.
- Qwen4 passed Stock Cart on both routes in all five rounds. The two-repair route solved five of five invoice tasks. Review then repair solved four. Nano passed all ten invoice and ten Stock Cart submissions in the supplement. This small experiment gives no reason to turn review on by default.
- Below 35B, none of the four smaller models delivered a perfect Second Date in this sample. The short request budget, single task and ambiguous whitespace behavior limit that conclusion. These data do not measure workstation speed or the reliability of every project type.

## Reproduce the contracts

Use the source at commit 0fdfe95 with the recorded presets. For a local replay, call verify from bench/refocus.js with a fresh bench/applet-browser.js instance, task ID and saved files. No model call is needed to regrade. The frozen scripts use an explicit campaign opt-in for paid requests. No output from these synthetic tests should be deployed without review.
