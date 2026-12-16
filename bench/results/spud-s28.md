# Test-first coding experiment

Each of ten OpenRouter models received one tool-enabled creation pass per app. The TDD run used spud-s27 with the neutral starter, skills off, 24 turns, 48 tool calls and a 766-second session ceiling. Independent grading ran afterward in Docker. Timing excludes private grading. The earlier comparison groups used different revisions and provider conditions. These are single observations, with no paired random seeds.

| Task | Strategy | Checks | Submissions | Perfect | Deadlines | Provider errors | Mean seconds | Reported USD |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| dating | Neutral | 20/90 | 8 | 2 | 0 | 0 | 117.5 | 0.05425 |
| dating | Skills | 66/90 | 9 | 4 | 1 | 0 | 215.6 | 0.06691 |
| dating | TDD | 33/90 | 7 | 1 | 2 | 0 | 247.9 | 0.06826 |
| kiosk | Neutral | 54/90 | 9 | 4 | 1 | 1 | 193.0 | 0.05401 |
| kiosk | Skills | 29/90 | 9 | 1 | 1 | 0 | 213.9 | 0.08059 |
| kiosk | TDD | 9/90 | 4 | 0 | 1 | 0 | 160.3 | 0.07631 |

Missing submissions earn zero points. A dash means there was no qualifying implementation submission. A numeric zero means the submitted code passed no independent checks. The kiosk grader exercises storage only. Provider costs can exclude interrupted calls.

| Model | Dating /9 | Seconds | Stop | Kiosk /9 | Seconds | Stop |
|---|---:|---:|---|---:|---:|---|
| qwen/qwen3.5-9b | 9 | 33.8 | stalled | — | 16.3 | stalled |
| mistralai/ministral-3b-2512 | 0 | 54.6 | turn_budget | — | 51.1 | turn_budget |
| mistralai/ministral-8b-2512 | 8 | 108.8 | turn_budget | 1 | 105.1 | turn_budget |
| ibm-granite/granite-4.2-8b | — | 349.5 | turn_budget | 6 | 275.5 | turn_budget |
| liquid/lfm-3-1.7b | 0 | 64.1 | stalled | 1 | 100.4 | turn_budget |
| prism-ml/ternary-bonsai-2-9b | 0 | 138.2 | turn_budget | — | 94.1 | turn_budget |
| qwen/qwen3-vl-8b-instruct | — | 766.0 | deadline | — | 766.0 | deadline |
| google/gemma-3-12b-it | — | 23.9 | failed_check | — | 38.0 | failed_check |
| qwen/qwen3-14b | 8 | 766.0 | deadline | — | 54.7 | stalled |
| mistralai/ministral-14b-2512 | 8 | 173.6 | turn_budget | 1 | 102.0 | turn_budget |

## How far the model got

Entering green means the harness recognized a failing assertion. Reaching refactor means the current public checks passed after an edit. Neither guarantees a working submission. Setup means a dependency or module needed attention. A run can visit several phases. Blocked edits count individual rejected write calls. Other columns count runs.

| Task | Setup | Entered green | Reached refactor | Blocked edits | Restored | Stalled | Turn limit |
|---|---:|---:|---:|---:|---:|---:|---:|
| dating | 1 | 8 | 0 | 13 | 0 | 2 | 5 |
| kiosk | 6 | 3 | 1 | 28 | 0 | 2 | 6 |

## What to try next

Keep Guided checks as the default. The test-first experiment rejected implementation edits before the model had a demonstrably failing assertion. A missing dependency or a bad fixture could consume most of the turn budget. Compare this strict policy with a suggestion plus a retrievable draft of a blocked edit. Measure how many turns it takes to make the first lasting change and how often a later test repair forces the same behavior through another cycle.

Qwen3.5 9B passed all dating transcripts despite a stalled session. After revising its own test, the harness asked for another failing assertion on code that already passed. Granite 4.2 8B hit the same problem on the kiosk. The revised harness now checks corrected tests against the earlier implementation in an isolated copy. Both traces passed this replay check. No model rerun is included for that change.

## Reproduction

Run the following at spud-s27 outside CI with Docker and the benchmark credential available. Unset SPUD_TEACH. Use the export script from spud-s28 with the two private output directories in order. The export verifies starter contents against the measured tag.

    node bench/router.js --tdd --all
    node bench/router.js --kiosk --tdd --all
    node scripts/tdd-results.cjs DATING_DIRECTORY KIOSK_DIRECTORY

The later diagnostic changes are outside this measurement. [Kiosk trace review](../../docs/kiosk-review.md) explains the historical skills runs.
