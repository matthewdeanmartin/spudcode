# Browser refocus · 1 of 5 rounds

4 perfect submissions among 15 graded. 7 ungraded. OpenRouter reported $0.0116630 across 65 requests. 0 independent rechecks differed or failed.

Every round starts fresh. The same seven models get Second Date in Guided and unguided bounded modes. Qwen4 and Mistral Nano also get Stock Cart and an invoice repair with two equal-budget routes. One route edits twice. The other reviews the broken source before one edit. Only the public example feeds back. The invoice experiment uses direct source responses. All generated code runs inside the browser sandbox.

The reduced design keeps the full reservation under $5. It omits live workflow and state comparisons. The [manifest](manifest.json) freezes the model presets from earlier calibration, five shuffles and source hashes. Limits are five requests per date run, six for Stock Cart, two for invoices, 48,000 serialized input bytes per request and 180 seconds per submission. Prices use [OpenRouter’s model catalog](https://openrouter.ai/api/v1/models). These are hosted measurements. Cache token counts were unavailable.

| Model | Task | Mode | Perfect | Graded | Ungraded | USD | USD per perfect | Flips |
|---|---|---|---:|---:|---:|---:|---:|---:|
| liquid/lfm-3-1.7b | date | guided | 0 | 1 | 0 | 0.0025697 | — | 0 |
| liquid/lfm-3-1.7b | date | agent | 0 | 1 | 0 | 0.0016745 | — | 0 |
| mistralai/ministral-3b-2512 | date | guided | 0 | 1 | 0 | 0.0001655 | — | 0 |
| mistralai/ministral-3b-2512 | date | agent | 0 | 1 | 0 | 0.0002968 | — | 0 |
| mistralai/ministral-8b-2512 | date | guided | 0 | 1 | 0 | 0.0005304 | — | 0 |
| mistralai/ministral-8b-2512 | date | agent | 0 | 1 | 0 | 0.0003879 | — | 0 |
| qwen/qwen3-14b | date | guided | 0 | 0 | 1 | 0.0009979 | — | 0 |
| qwen/qwen3-14b | date | agent | 0 | 1 | 0 | 0.0011449 | — | 0 |
| openai/gpt-6-luna | date | guided | 0 | 1 | 0 | 0.0005652 | — | 0 |
| openai/gpt-6-luna | date | agent | 0 | 1 | 0 | 0.0007277 | — | 0 |
| qwen/qwen4-35b-a3b | date | guided | 0 | 1 | 0 | 0.0001933 | — | 0 |
| qwen/qwen4-35b-a3b | date | agent | 0 | 1 | 0 | 0.0003584 | — | 0 |
| qwen/qwen4-35b-a3b | stock | guided | 1 | 1 | 0 | 0.0004061 | 0.0004061 | 0 |
| qwen/qwen4-35b-a3b | stock | agent | 1 | 1 | 0 | 0.0007838 | 0.0007838 | 0 |
| qwen/qwen4-35b-a3b | repair | repair | 1 | 1 | 0 | 0.0004897 | 0.0004897 | 0 |
| qwen/qwen4-35b-a3b | repair | review | 1 | 1 | 0 | 0.0003711 | 0.0003711 | 0 |
| mistralai/mistral-5-nano | date | guided | 0 | 0 | 1 | 0.0000000 | — | 0 |
| mistralai/mistral-5-nano | date | agent | 0 | 0 | 1 | 0.0000000 | — | 0 |
| mistralai/mistral-5-nano | stock | guided | 0 | 0 | 1 | 0.0000000 | — | 0 |
| mistralai/mistral-5-nano | stock | agent | 0 | 0 | 1 | 0.0000000 | — | 0 |
| mistralai/mistral-5-nano | repair | repair | 0 | 0 | 1 | 0.0000000 | — | 0 |
| mistralai/mistral-5-nano | repair | review | 0 | 0 | 1 | 0.0000000 | — | 0 |

Flips count perfect versus imperfect outcomes that changed between adjacent graded rounds. [Detailed scores](runs.csv) preserve original and rechecked results. Round files include synthetic source snapshots, provider status, public steps and review notes.

## Most frequent misses

- malformed guesses · 9
- early EOF · 6
- squared terms · 3
- complements · 3
- substitutes · 3
- negative best and stop · 3
- budget and signs · 3
- linear and zero gifts · 2

## Incomplete cells

- Round 1 · 3-date-guided · The operation was aborted due to timeout
- Round 1 · 6-date-guided · 404
- Round 1 · 6-date-agent · 404
- Round 1 · 6-stock-guided · 404
- Round 1 · 6-stock-agent · 404
- Round 1 · 6-repair-repair · OpenRouter failure 404 code 404
- Round 1 · 6-repair-review · OpenRouter failure 404 code 404
