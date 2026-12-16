# Starter comparison

One OpenRouter session per model, challenge and starter. The greeting control uses spud-s22-control and the domain-neutral version uses spud-s22. Both use the same request, harness, tools, unchanged-scaffold guard and multi-file Python grader. Source snapshots were checked against the tagged templates.

Four concurrent slots per cohort. Runs overlapped and include provider latency, Docker tool calls and public checks. Times exclude setup and private grading. Reported spend sums returned usage data and can omit interrupted requests. Missing submissions contribute zero. A stop reason describes the harness exit independently of the submitted code. The kiosk grade covers the store only. With one attempt per cell, differences are descriptive and sensitive to service errors and sampling.

| Task | Starter | Checks | Perfect | No submission | Median seconds | Reported USD | Provider errors | Deadlines |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| dating | Greeting | 46/90 | 2 | 1 | 112.0 | 0.05415 | 1 | 1 |
| dating | Neutral | 20/90 | 2 | 2 | 85.8 | 0.05425 | 0 | 0 |
| kiosk | Greeting | 43/90 | 2 | 1 | 66.1 | 0.06195 | 0 | 0 |
| kiosk | Neutral | 54/90 | 4 | 1 | 99.1 | 0.05401 | 1 | 1 |

Each cell shows checks passed out of nine, wall seconds and stop reason. A dash means no submission.

| Model | Dating greeting | Dating neutral | Kiosk greeting | Kiosk neutral |
|---|---|---|---|---|
| qwen/qwen3.5-9b | 9 · 61.0s · turn_budget | 0 · 68.9s · turn_budget | 9 · 23.4s · answered | 9 · 27.1s · answered |
| mistralai/ministral-3b-2512 | 6 · 45.1s · turn_budget | 1 · 74.2s · turn_budget | 6 · 53.4s · turn_budget | 0 · 69.3s · turn_budget |
| mistralai/ministral-8b-2512 | 0 · 186.2s · provider error | 9 · 97.4s · turn_budget | 0 · 93.7s · turn_budget | 6 · 112.3s · turn_budget |
| ibm-granite/granite-4.2-8b | 8 · 667.2s · turn_budget | — · 350.6s · empty | 6 · 614.2s · turn_budget | 9 · 378.7s · provider error |
| liquid/lfm-3-1.7b | 9 · 142.3s · turn_budget | 0 · 101.7s · truncated | 6 · 65.0s · answered | 6 · 186.5s · turn_budget |
| prism-ml/ternary-bonsai-2-9b | 0 · 81.7s · turn_budget | 0 · 99.8s · turn_budget | 0 · 112.5s · turn_budget | 0 · 198.3s · turn_budget |
| qwen/qwen3-vl-8b-instruct | 0 · 766.0s · deadline | 1 · 63.0s · stalled | 1 · 67.3s · stalled | 6 · 766.0s · deadline |
| google/gemma-3-12b-it | — · 25.1s · failed_check | — · 29.9s · failed_check | — · 35.1s · failed_check | — · 26.3s · failed_check |
| qwen/qwen3-14b | 7 · 477.7s · stalled | 0 · 230.7s · stalled | 9 · 310.6s · answered | 9 · 79.3s · answered |
| mistralai/ministral-14b-2512 | 7 · 72.6s · turn_budget | 9 · 59.2s · turn_budget | 6 · 50.4s · answered | 9 · 85.9s · answered |

## What did the kiosk tests catch?

The nine checks grade the store. They do not validate the browser interface. We also ran the submitted test file against a deliberately broken store. A test that still passes there is weak evidence. Changes below compare final files with their original starter contents, so restored edits count as unchanged.

- Greeting had 7 passing test files. 3 caught the broken store. 3 were unchanged starter tests.
- Neutral had 9 passing test files. 3 caught the broken store. 6 were unchanged starter tests.

## Sensitivity to interruptions

As a secondary comparison, drop both attempts for a model on a task if either had a provider error or deadline. Keep the original table as the primary result. This subset can favor faster models.

- dating · Greeting 46/72 · Neutral 10/72
- kiosk · Greeting 36/72 · Neutral 39/72

Rebuild each tagged grading image with `npm run image:grader`. Run `node bench/router.js --template --all` and `node bench/router.js --kiosk --template --all` outside CI. Use `node scripts/template-results.cjs` with the four private directories in table order to regenerate this report and the [sanitized replays](../../ui/template-runs.json).
