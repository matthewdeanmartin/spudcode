# Offline spreadsheet applets on OpenRouter

[Attempt data](data-applets.csv) · [Tasks](../office/web/data.js) · [Grader](../office/web/data-grade.js)

The four tasks ask for offline browser apps. Each app earns up to nine points for starting offline, importing data, providing controls and columns, producing the example report, handling another workbook, edge cases and invalid inputs, responding to changes, and exporting the results. A perfect app passed every check.

| Model | Expenses | Pivot | Regression | Chart | Points | Perfect apps | USD |
|---|---:|---:|---:|---:|---:|---:|---:|
| qwen/qwen4-35b-a3b | 9 | 9 | 9 | 9 | 36/36 | 4 | $0.001590 |
| qwen/qwen3-14b | 2 | 3 | 2 | 3 | 10/36 | 0 | $0.014050 |
| mistralai/ministral-14b-2512 | 6 | 3 | — | — | 9/18 | 0 | $0.014403 |
| mistralai/mistral-5-nano | 2 | 2 | 2 | 2 | 8/36 | 0 | $0.008012 |
| mistralai/ministral-3b-2512 | 1 | 4 | 2 | 0 | 7/36 | 0 | $0.024937 |
| mistralai/ministral-8b-2512 | 2 | — | — | — | 2/9 | 0 | $0.011181 |

Each numeric cell is one attempt using the recommended website settings where available. A dash means the run ended without a grade. The spending guard interrupted four attempts and the request size limit interrupted Ministral 14B on regression. The two partial totals cannot be compared directly with scores out of 36. Nano ran with the provider default temperature on its zero-data-retention endpoint because it did not advertise temperature support. Each attempt had up to five minutes, 18 turns, 32 tool calls and 4,096 output tokens per response. The CSV records whether the model used tools or returned complete files in its reply. Hosting, sampling and the choice of editing mode can affect the scores. These results do not measure local inference.

The 24 attempts reported $0.074174. An interrupted start reported another $0.004967, bringing reported usage to $0.079141. Some calls reached the deadline without final billing information. The table includes usage from incomplete tasks. Later requests had byte limits to stay within the spending guard. Qwen2.5-Coder 1.5B and 7B were unavailable in the OpenRouter catalog.

The local recordings include [Qwen4’s passing apps](https://spudcode.local/#/analytics/recordings?source=Campaign%20%C2%B7%20Data%20Applets%20%C2%B7%20r1%20%C2%B7%20UuSjhI&evidence=websites) and [the other models’ attempts](https://spudcode.local/#/analytics/recordings?source=Campaign%20%C2%B7%20Data%20Applets%20%C2%B7%20all%20%C2%B7%20Bi6YSu&evidence=sites).

## What changed for Qwen4

The original run lost controls and charts during upload. Replaying the saved files unchanged against the fixed runtime raised expense cleanup from 3 to 9 and the dashboard from 3 to 8. The pivot stayed at 7 because the app reset the selected year. The original regression request hit a provider rate limit and has no baseline grade.

The fresh run passed all 36 checks. The model read the new API guide and could set up controls on upload separately from recalculation. Only the replay isolates the effect of the runtime change.

## Where smaller models got stuck

On the pivot task, Mistral 5 Nano used 4,095 of its 4,096 output tokens for reasoning twice and left the starter code in place. Qwen3 14B exhausted its output limit three times on expense cleanup. Ministral 14B got the refund switch and downloads working but missed the rejected-row count on three datasets.
