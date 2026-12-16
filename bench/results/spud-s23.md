# Compact template guidance

Each model attempted each task once with the neutral starter and a short project skill added to the system message. The comparison uses the earlier neutral runs from spud-s22. No second repair session. Results describe these samples only. Provider variability, sampling, elapsed time and intervening harness changes limit causal conclusions.

| Task | Condition | Checks | Perfect | Starter test unchanged | Provider errors | Deadlines | Skill calls | Mean seconds | Reported USD |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| dating | Neutral | 20/90 | 2 | 3 | 0 | 0 | 1 | 117.5 | 0.05425 |
| dating | Skills | 66/90 | 4 | 3 | 0 | 1 | 1 | 215.6 | 0.06691 |
| kiosk | Neutral | 54/90 | 4 | 7 | 1 | 1 | 0 | 193.0 | 0.05401 |
| kiosk | Skills | 29/90 | 1 | 8 | 0 | 1 | 0 | 213.9 | 0.08059 |

Missing submissions contribute zero. Times cover the agent session and exclude private grading. Kiosk scores measure storage behavior only. Skill calls count explicit tool uses, separate from the automatic guidance. Costs can omit interrupted requests.

| Model | Dating before → after | Kiosk before → after | Dating stop | Kiosk stop |
|---|---|---|---|---|
| qwen/qwen3.5-9b | 0 → 9 | 9 → 1 | turn_budget · 51s | turn_budget · 70s |
| mistralai/ministral-3b-2512 | 1 → 7 | 0 → 0 | turn_budget · 61s | turn_budget · 129s |
| mistralai/ministral-8b-2512 | 9 → 8 | 6 → 6 | turn_budget · 76s | turn_budget · 85s |
| ibm-granite/granite-4.2-8b | — → 9 | 9 → 6 | deadline · 766s | turn_budget · 576s |
| liquid/lfm-3-1.7b | 0 → 9 | 6 → 6 | turn_budget · 151s | truncated · 85s |
| prism-ml/ternary-bonsai-2-9b | 0 → 7 | 0 → 0 | turn_budget · 184s | turn_budget · 151s |
| qwen/qwen3-vl-8b-instruct | 1 → 0 | 6 → 0 | turn_budget · 81s | turn_budget · 152s |
| google/gemma-3-12b-it | — → — | — → — | failed_check · 44s | empty · 17s |
| qwen/qwen3-14b | 0 → 9 | 9 → 1 | answered · 603s | deadline · 766s |
| mistralai/ministral-14b-2512 | 9 → 8 | 9 → 9 | turn_budget · 138s | answered · 107s |

## What happened with Granite

Granite wrote app.py around 342 seconds into the dating attempt. Later edits targeted the tests. At the deadline the harness restored an earlier snapshot containing only the app.py change. It scored 9/9 on the independent grader. The kiosk run also restored an earlier snapshot. Only src/store.mjs differed from the starter and it scored 6/9. Neither final submission changed the starter tests. The kiosk result says nothing about a working browser interface.

The measured tag predates a reporting fix that preserves the starter-only label across restores. The scores above use the original graded submissions.

## Reproduction

The original experiment used spud-s23-skills with SPUD_TEACH=1. In the current checkout run the following outside CI with Docker and OpenRouter configured. The export expects the two resulting private directories in that order.

    node bench/router.js --template --teach --all
    node bench/router.js --kiosk --template --teach --all
    node scripts/skill-results.cjs DATING_DIRECTORY KIOSK_DIRECTORY
