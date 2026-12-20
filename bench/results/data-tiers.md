# Spreadsheet benchmark across seven hosted models

[Attempt data](data-tiers.csv) · [Previous run](data-applets.md) · [Runner](../office/web/data-tiers.js) · [Tasks](../office/web/data.js)

On the machine that ran this campaign, open [passing apps](https://spudcode.local/#/analytics/recordings?source=Campaign%20%C2%B7%20Data%20tiers%20%C2%B7%20iabA7h&evidence=websites) or [all attempts](https://spudcode.local/#/analytics/recordings?source=Campaign%20%C2%B7%20Data%20tiers%20%C2%B7%20iabA7h&evidence=sites).

Each model had one attempt per app. Each app earns up to nine points for offline startup, importing the file, controls and headings, output on the example, another workbook, edge cases, invalid input, interaction and downloads. Perfect means all nine checks passed. Only pairs graded in both runs contribute to the before and after column. A dash indicates missing evidence.

| OpenRouter model | Expenses | Pivot | Regression | Chart | Score | Perfect | Before → after on shared tasks | Low-effort retries | Reported USD |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| qwen/qwen4-35b-a3b | 9 | 9 | 9 | 9 | 36/36 | 4 | 36 → 36 of 36 | 0 | $0.001511 |
| mistralai/mistral-5-nano | 9 | 2 | 9 | 9 | 29/36 | 3 | 8 → 29 of 36 | 4 | $0.008378 |
| mistralai/ministral-14b-2512 | 9 | 8 | 3 | 8 | 28/36 | 1 | 9 → 17 of 18 | 0 | $0.019438 |
| mistralai/ministral-8b-2512 | 3 | 9 | 3 | 3 | 18/36 | 1 | 2 → 3 of 9 | 0 | $0.014731 |
| liquid/lfm-3-1.7b | 2 | 2 | 2 | 2 | 8/36 | 0 | — | 4 | $0.010129 |
| mistralai/ministral-3b-2512 | 3 | 3 | 3 | 1 | 10/36 | 0 | 7 → 10 of 36 | 0 | $0.010468 |
| qwen/qwen3-14b | 3 | 2 | 9 | 3 | 17/36 | 1 | 10 → 17 of 36 | 5 | $0.014644 |

Across 19 matched attempts, scores went from 72 to 112 of 171. Perfect apps went from 4 to 9. Each result is a single sample. The changes ran together, so individual effects cannot be isolated.

The low-effort retry triggered on 12 attempts. Of those, 6 changed the starter and 4 passed all checks. On expense cleanup, Nano spent 4,095 of 4,096 output tokens reasoning. Its next response wrote a working app. Liquid left the starter unchanged on all four tasks despite the retries.

## What the scores missed

**10 of 28 apps earned 9/9. Nine of those ten showed a useful warning when we replayed the invalid file.** Qwen3 14B's regression app tried to write to an undefined property, `D.issues`. Users saw a JavaScript exception instead of the five-row minimum. The current grader accepts an error with no results and disabled downloads. We kept that original grade for comparison. Requiring a useful warning would bring the matched result to 111/171 and 8 fully passing apps out of 19.

All seven unsuccessful Ministral 3B and 8B submissions referenced helpers absent from the offline API, including `D.clear` and `D.controls`. A useful next experiment is to identify the missing method in the diagnostic and show the standard DOM equivalent. For example, the app can clear controls with `document.getElementById('controls').replaceChildren()`.

## Conditions

We used the data-v2 workflow and the same office-data-v1 grading rules. The harness protects the supplied page, gives the whole-file editor a compact API guide, loads a public CSV for interactive inspection and improves error messages. On a truncated reply dominated by reasoning, the next existing retry requests low effort if the user has no explicit setting.

Four workers shared a $0.25 guard and 40 minutes. Each attempt had five minutes of agent time, 18 turns, 32 tool calls and 4,096 output tokens per reply. We used website presets where available and the default tools otherwise. Nano used the zero-data-retention endpoint with provider-default temperature. For the smaller memory tiers, hosted performance does not establish local hardware fit or speed.

The campaign took 18 minutes including one routing retry. Four initial Qwen3 pivot requests returned HTTP 429 without a generation. We retried only that ungraded task, allowing other endpoints for the same model at up to $0.18 per million input tokens and $0.36 per million output tokens. DeepInfra served the retry. Its score is the only grade for that pair. The CSV includes the four rejected requests in the request count.

Reported charges total $0.079299. The runner reserved another $0.005898 because the Qwen3 dashboard task reached its deadline without a final bill. The actual charge for that request is unknown.
