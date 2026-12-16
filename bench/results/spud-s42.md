# Python CLI pilot · spud-s42

Ten models each got one OpenRouter attempt per challenge. We used guided neutral starters, adaptive tool batching, automatic skill injection off and up to four concurrent workers. Each attempt allowed 24 turns, 48 tools and 766 seconds. Both challenges use the Python CLI starter with pytest. The earlier totals pool six historical conditions per task. They are context for the pilot and do not contribute to its score. Password checks measure output and policy compliance. A perfect score cannot certify randomness or security.

Each task is worth nine checks. A dash means no submission and contributes zero. Time covers the session including tools, excluding setup and private grading. Median time includes early stops. Reported charges may omit interrupted requests. Provider routing and sampling vary. This is one observation per cell.

| Model | Password | Reader | Total / 18 | Perfect | Median seconds | Reported USD | Earlier Date / 54 | Earlier Kiosk / 54 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| ibm-granite/granite-4.2-8b | 9 | 9 | 18 | 2 | 178.9 | 0.00796 | 35 | 45 |
| qwen/qwen3-14b | 8 | 9 | 17 | 1 | 238.7 | 0.00908 | 33 | 29 |
| liquid/lfm-3-1.7b | 6 | 5 | 11 | 0 | 75.2 | 0.01111 | 35 | 20 |
| qwen/qwen3.5-9b | 2 | 8 | 10 | 0 | 51.2 | 0.01821 | 45 | 36 |
| mistralai/ministral-3b-2512 | 6 | 4 | 10 | 0 | 52.2 | 0.00458 | 21 | 11 |
| mistralai/ministral-14b-2512 | 6 | — | 6 | 0 | 21.2 | 0.00181 | 47 | 40 |
| qwen/qwen3-vl-8b-instruct | 6 | — | 6 | 0 | 480.9 | 0.01477 | 3 | 8 |
| mistralai/ministral-8b-2512 | 2 | — | 2 | 0 | 35.3 | 0.00334 | 41 | 25 |
| google/gemma-3-12b-it | — | — | 0 | 0 | 11.0 | 0.00056 | 0 | 0 |
| prism-ml/ternary-bonsai-2-9b | 0 | 0 | 0 | 0 | 193.2 | 0.01714 | 17 | 0 |

| Challenge | Checks / 90 | Perfect | Missing | Median seconds | Provider errors | Deadlines |
|---|---:|---:|---:|---:|---:|---:|
| Password generator | 45 | 1 | 1 | 69.5 | 1 | 0 |
| CLI reader | 35 | 2 | 4 | 65.1 | 1 | 1 |

80/180 checks across 15 submissions. 3 perfect scores. $0.08855 reported.

## Session time and exit reason

| Model | Password | Reader |
|---|---|---|
| ibm-granite/granite-4.2-8b | 250.5s · turn_budget | 107.2s · stalled |
| qwen/qwen3-14b | 158.9s · answered | 318.5s · truncated |
| liquid/lfm-3-1.7b | 75.0s · turn_budget | 75.5s · turn_budget |
| qwen/qwen3.5-9b | 50.4s · turn_budget | 51.9s · turn_budget |
| mistralai/ministral-3b-2512 | 49.8s · turn_budget | 54.6s · turn_budget |
| mistralai/ministral-14b-2512 | 33.5s · answered | 8.9s · stalled |
| qwen/qwen3-vl-8b-instruct | 195.7s · error (provider error) | 766.0s · deadline |
| mistralai/ministral-8b-2512 | 64.0s · turn_budget | 6.7s · error (provider error) |
| google/gemma-3-12b-it | 16.0s · failed_check | 6.1s · failed_check |
| prism-ml/ternary-bonsai-2-9b | 170.9s · turn_budget | 215.4s · turn_budget |

## Checks passed by task

### Password generator

| Check | All attempts | Submitted programs |
|---|---:|---:|
| Default policy | 7 / 10 | 7 / 9 |
| Digits only | 3 / 10 | 3 / 9 |
| Every selected class at minimum length | 6 / 10 | 6 / 9 |
| Letters only | 5 / 10 | 5 / 9 |
| Exclusions leave one symbol | 2 / 10 | 2 / 9 |
| Impossible length | 3 / 10 | 3 / 9 |
| Empty required class | 7 / 10 | 7 / 9 |
| Unknown class | 6 / 10 | 6 / 9 |
| Fresh default samples | 6 / 10 | 6 / 9 |

### CLI reader

| Check | All attempts | Submitted programs |
|---|---:|---:|
| First page defaults | 4 / 10 | 4 / 6 |
| Numbered page with blank and Unicode lines | 3 / 10 | 3 / 6 |
| Partial last page | 3 / 10 | 3 / 6 |
| Beyond EOF | 5 / 10 | 5 / 6 |
| Invalid page | 5 / 10 | 5 / 6 |
| Invalid size | 5 / 10 | 5 / 6 |
| Save and render | 2 / 10 | 2 / 6 |
| Reload named page in another process | 3 / 10 | 3 / 6 |
| Unknown bookmark | 5 / 10 | 5 / 6 |

[Pilot findings and grader reliability](spud-s42-review.md)

Run node bench/router.js --password --template --all and node bench/router.js --reader --template --all at spud-s42 with Docker and OpenRouter configured. To reproduce this report from the private run directory use node scripts/suite-results.cjs DIRECTORIES at spud-s43. Only the [sanitized replays](../../ui/suite-runs.json) ship with the app.
