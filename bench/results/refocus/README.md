# Browser refocus · 4 of 5 rounds

18 perfect submissions among 61 graded. 27 ungraded. OpenRouter reported $0.0534681 across 272 requests. 0 independent rechecks differed or failed.

Every round starts fresh. The same seven models get Second Date in Guided and unguided bounded modes. Qwen4 and Mistral Nano also get Stock Cart and an invoice repair with two equal-budget routes. One route edits twice. The other reviews the broken source before one edit. Only the public example feeds back. The invoice experiment uses direct source responses. All generated code runs inside the browser sandbox.

The reduced design keeps the full reservation under $5. It omits live workflow and state comparisons. The [manifest](manifest.json) freezes the model presets from earlier calibration, five shuffles and source hashes. Limits are five requests per date run, six for Stock Cart, two for invoices, 48,000 serialized input bytes per request and 180 seconds per submission. Prices use [OpenRouter’s model catalog](https://openrouter.ai/api/v1/models). These are hosted measurements. Cache token counts were unavailable.

| Model | Task | Mode | Perfect | Graded | Ungraded | USD | USD per perfect | Flips |
|---|---|---|---:|---:|---:|---:|---:|---:|
| liquid/lfm-3-1.7b | date | guided | 0 | 4 | 0 | 0.0123280 | — | 0 |
| liquid/lfm-3-1.7b | date | agent | 0 | 4 | 0 | 0.0081228 | — | 0 |
| mistralai/ministral-3b-2512 | date | guided | 0 | 4 | 0 | 0.0005546 | — | 0 |
| mistralai/ministral-3b-2512 | date | agent | 0 | 4 | 0 | 0.0008130 | — | 0 |
| mistralai/ministral-8b-2512 | date | guided | 0 | 4 | 0 | 0.0020095 | — | 0 |
| mistralai/ministral-8b-2512 | date | agent | 0 | 4 | 0 | 0.0013246 | — | 0 |
| qwen/qwen3-14b | date | guided | 0 | 2 | 2 | 0.0057272 | — | 0 |
| qwen/qwen3-14b | date | agent | 0 | 3 | 1 | 0.0064706 | — | 0 |
| openai/gpt-6-luna | date | guided | 1 | 4 | 0 | 0.0028871 | 0.0028871 | 2 |
| openai/gpt-6-luna | date | agent | 1 | 4 | 0 | 0.0032961 | 0.0032961 | 2 |
| qwen/qwen4-35b-a3b | date | guided | 0 | 4 | 0 | 0.0010013 | — | 0 |
| qwen/qwen4-35b-a3b | date | agent | 1 | 4 | 0 | 0.0012177 | 0.0012177 | 1 |
| qwen/qwen4-35b-a3b | stock | guided | 4 | 4 | 0 | 0.0016860 | 0.0004215 | 0 |
| qwen/qwen4-35b-a3b | stock | agent | 4 | 4 | 0 | 0.0029742 | 0.0007435 | 0 |
| qwen/qwen4-35b-a3b | repair | repair | 4 | 4 | 0 | 0.0014159 | 0.0003540 | 0 |
| qwen/qwen4-35b-a3b | repair | review | 3 | 4 | 0 | 0.0016396 | 0.0005465 | 2 |
| mistralai/mistral-5-nano | date | guided | 0 | 0 | 4 | 0.0000000 | — | 0 |
| mistralai/mistral-5-nano | date | agent | 0 | 0 | 4 | 0.0000000 | — | 0 |
| mistralai/mistral-5-nano | stock | guided | 0 | 0 | 4 | 0.0000000 | — | 0 |
| mistralai/mistral-5-nano | stock | agent | 0 | 0 | 4 | 0.0000000 | — | 0 |
| mistralai/mistral-5-nano | repair | repair | 0 | 0 | 4 | 0.0000000 | — | 0 |
| mistralai/mistral-5-nano | repair | review | 0 | 0 | 4 | 0.0000000 | — | 0 |

Flips count perfect versus imperfect outcomes that changed between adjacent graded rounds. [Detailed scores](runs.csv) preserve original and rechecked results. Round files include synthetic source snapshots, provider status, public steps and review notes.

## Most frequent misses

- malformed guesses · 36
- early EOF · 26
- complements · 13
- substitutes · 13
- negative best and stop · 13
- budget and signs · 13
- squared terms · 10
- below minus one · 9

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
