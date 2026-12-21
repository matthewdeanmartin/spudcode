# Browser refocus · 2 of 5 rounds

7 perfect submissions among 30 graded. 14 ungraded. OpenRouter reported $0.0268637 across 135 requests. 0 independent rechecks differed or failed.

Every round starts fresh. The same seven models get Second Date in Guided and unguided bounded modes. Qwen4 and Mistral Nano also get Stock Cart and an invoice repair with two equal-budget routes. One route edits twice. The other reviews the broken source before one edit. Only the public example feeds back. The invoice experiment uses direct source responses. All generated code runs inside the browser sandbox.

The reduced design keeps the full reservation under $5. It omits live workflow and state comparisons. The [manifest](manifest.json) freezes the model presets from earlier calibration, five shuffles and source hashes. Limits are five requests per date run, six for Stock Cart, two for invoices, 48,000 serialized input bytes per request and 180 seconds per submission. Prices use [OpenRouter’s model catalog](https://openrouter.ai/api/v1/models). These are hosted measurements. Cache token counts were unavailable.

| Model | Task | Mode | Perfect | Graded | Ungraded | USD | USD per perfect | Flips |
|---|---|---|---:|---:|---:|---:|---:|---:|
| liquid/lfm-3-1.7b | date | guided | 0 | 2 | 0 | 0.0063498 | — | 0 |
| liquid/lfm-3-1.7b | date | agent | 0 | 2 | 0 | 0.0041419 | — | 0 |
| mistralai/ministral-3b-2512 | date | guided | 0 | 2 | 0 | 0.0003369 | — | 0 |
| mistralai/ministral-3b-2512 | date | agent | 0 | 2 | 0 | 0.0004674 | — | 0 |
| mistralai/ministral-8b-2512 | date | guided | 0 | 2 | 0 | 0.0010336 | — | 0 |
| mistralai/ministral-8b-2512 | date | agent | 0 | 2 | 0 | 0.0007618 | — | 0 |
| qwen/qwen3-14b | date | guided | 0 | 0 | 2 | 0.0028714 | — | 0 |
| qwen/qwen3-14b | date | agent | 0 | 2 | 0 | 0.0028977 | — | 0 |
| openai/gpt-6-luna | date | guided | 0 | 2 | 0 | 0.0013586 | — | 0 |
| openai/gpt-6-luna | date | agent | 0 | 2 | 0 | 0.0016188 | — | 0 |
| qwen/qwen4-35b-a3b | date | guided | 0 | 2 | 0 | 0.0005151 | — | 0 |
| qwen/qwen4-35b-a3b | date | agent | 0 | 2 | 0 | 0.0006523 | — | 0 |
| qwen/qwen4-35b-a3b | stock | guided | 2 | 2 | 0 | 0.0008698 | 0.0004349 | 0 |
| qwen/qwen4-35b-a3b | stock | agent | 2 | 2 | 0 | 0.0014796 | 0.0007398 | 0 |
| qwen/qwen4-35b-a3b | repair | repair | 2 | 2 | 0 | 0.0006950 | 0.0003475 | 0 |
| qwen/qwen4-35b-a3b | repair | review | 1 | 2 | 0 | 0.0008140 | 0.0008140 | 1 |
| mistralai/mistral-5-nano | date | guided | 0 | 0 | 2 | 0.0000000 | — | 0 |
| mistralai/mistral-5-nano | date | agent | 0 | 0 | 2 | 0.0000000 | — | 0 |
| mistralai/mistral-5-nano | stock | guided | 0 | 0 | 2 | 0.0000000 | — | 0 |
| mistralai/mistral-5-nano | stock | agent | 0 | 0 | 2 | 0.0000000 | — | 0 |
| mistralai/mistral-5-nano | repair | repair | 0 | 0 | 2 | 0.0000000 | — | 0 |
| mistralai/mistral-5-nano | repair | review | 0 | 0 | 2 | 0.0000000 | — | 0 |

Flips count perfect versus imperfect outcomes that changed between adjacent graded rounds. [Detailed scores](runs.csv) preserve original and rechecked results. Round files include synthetic source snapshots, provider status, public steps and review notes.

## Most frequent misses

- malformed guesses · 18
- early EOF · 12
- budget and signs · 7
- negative best and stop · 6
- squared terms · 5
- complements · 5
- substitutes · 5
- linear and zero gifts · 4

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
