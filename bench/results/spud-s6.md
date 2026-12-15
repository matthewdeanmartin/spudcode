# SpudCode sprint 6 · Second Date · 2026-12-15

OpenRouter, one autonomous creation pass per model, four concurrent slots.
Run npm run test:integration with the core and grading images ready.
The session has 766 seconds, 24 turns and 48 calls. No repair pass.
Agent time includes model requests and tools. Image preparation and final
grading are outside that timer. [Per-call metrics](spud-s6.json) exclude
source, task text, tool arguments and model responses.

| Model | Passed / 9 | Agent seconds | Tool calls | Stop |
|---|---:|---:|---:|---|
| qwen/qwen3.5-9b | 9 | 15.8 | 8 | failed_check |
| prism-ml/ternary-bonsai-2-9b | 9 | 43.4 | 8 | answered |
| ibm-granite/granite-4.2-8b | 9 | 142.4 | 12 | answered |
| mistralai/ministral-8b-2512 | 8 | 7.8 | 2 | answered |
| liquid/lfm-3-1.7b | 8 | 21.0 | 4 | answered |
| mistralai/ministral-14b-2512 | 8 | 36.4 | 12 | answered |
| mistralai/ministral-3b-2512 | 7 | 15.4 | 7 | answered |
| qwen/qwen3-vl-8b-instruct | 1 | 8.7 | 8 | answered |
| google/gemma-3-12b-it | Missing | 11.1 | 0 | missing |
| qwen/qwen3-14b | 0 | 47.9 | 4 | answered |

Nine submissions, 59 passed checks out of 90 possible. Gemma returned
inline code without saving it even after a reminder. Qwen3 14B submitted
a file that passed zero checks. Qwen3.5 ran pytest without any collected
tests (exit 5) yet its game passed all nine hidden checks. The agent
stop and the grader result measure different things. The command exits
nonzero for an absent file or runner error. Low scores are data.

The SmallCode capability DAG scored 48/90. One run with different
prompts, tools and provider routing cannot isolate a harness effect or
predict local quantized model performance.
