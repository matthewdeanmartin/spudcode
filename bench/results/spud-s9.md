# SpudCode · two-app comparison

OpenRouter, one creation session per model and condition. Revisions spud-s7
(kiosk baseline) and spud-s9 (guided kiosk and dating). No template picker
or template code in the runs. Agent seconds include tools and public checks,
excluding worker preparation and hidden grading. Four concurrent slots per
cohort. Workloads overlapped. Latencies include contention and routing.

| Condition | Checks | Complete file sets / 10 | Turn limits | Reported cost |
|---|---:|---:|---:|---:|
| baseline | 40/90 | 8 | 5 | $0.06086 |
| kiosk | 39/90 | 8 | 6 | $0.08951 |
| dating | 53/90 | 9 | 5 | $0.03424 |

| Model | Kiosk baseline | Kiosk guided | Own tests | Dating guided | Stops (kiosk / dating) |
|---|---:|---:|---|---:|---|
| qwen/qwen3.5-9b | 8 · 24.9s | 9 · 29.3s | passed | 9 · 5.3s | answered / error |
| mistralai/ministral-3b-2512 | 5 · 107.2s | 0 · 120.2s | absent | 0 · 36.5s | turn_budget / turn_budget |
| mistralai/ministral-8b-2512 | 3 · 43.2s | 9 · 77.6s | passed | 8 · 29.4s | turn_budget / turn_budget |
| ibm-granite/granite-4.2-8b | 9 · 237.3s | 9 · 424.4s | passed | 9 · 124.8s | turn_budget / answered |
| liquid/lfm-3-1.7b | Missing · 40.6s | 1 · 133.2s | failed | 9 · 46.8s | turn_budget / answered |
| prism-ml/ternary-bonsai-2-9b | 0 · 121.0s | 0 · 267.2s | empty | 1 · 162.3s | turn_budget / turn_budget |
| qwen/qwen3-vl-8b-instruct | 0 · 43.0s | 1 · 67.3s | failed | 1 · 28.4s | turn_budget / turn_budget |
| google/gemma-3-12b-it | Missing · 1.4s | Missing · 17.4s | absent | Missing · 9.7s | empty / failed_check |
| qwen/qwen3-14b | 9 · 271.2s | 1 · 126.6s | failed | 9 · 389.8s | stalled / answered |
| mistralai/ministral-14b-2512 | 6 · 49.3s | 9 · 34.2s | passed | 7 · 43.0s | answered / turn_budget |

## Findings

The kiosk moved from 40 to 39. Ministral 8B gained six and Ministral
14B gained three, while Qwen3 14B lost eight and Ministral 3B lost five.
Four guided submissions passed their own tests and rejected the broken
store, up from three. None triggered automatic rollback. Six kiosk and
five dating sessions hit the turn cap. These outcomes do not establish
a general gain. Sprint 11 adds an end-of-budget check for stale evidence.
The template picker and this later change have not been benchmarked.

Each score is out of nine. Missing primary files contribute no points to the
cohort total. Kiosk scores apply to store behavior only. No generated UI
has been independently verified. A complete file set means all requested
paths have content. The submitted test verdict is independent of hidden
checks. See [metrics](spud-s9.json) for broken-store detection and stops.

The controller budget was 24 model turns, 48 calls and 766 seconds.
The runner grades surviving files even after an error or stall. Qwen3.5
on dating returned HTTP 502 after producing a passing file. No retry.
These single observations do not establish causation. The [earlier dating
result](spud-s6.md) used a separate run. Do not treat it as a paired control.
