# Small models on ten office websites

**Qwen4 35B-A3B scored 90/90. Mistral 5 Nano scored 89/90 for the lowest cost among models scoring at least half the points.** Among models with a disclosed total size below 10B, Ministral 8B led with 81/90. These are hosted results. [Qwen4](https://openrouter.ai/qwen/qwen4-35b-a3b) activates 3B of 35B parameters per token. Local memory requirements depend on the full weights, quantization and runtime.

Open **Analytics → Campaign · Small models · 10 websites · m6FwLx → Combined frontier**. Choose **Reported cost** or **Agent time**. With the default 50% floor, the cost frontier includes Qwen4 and Mistral 5 Nano. The time frontier includes Qwen4 and GPT-4.1 Nano. For interactive submissions, choose **Passing websites** and select the campaign.

## Results

Each model had one graded attempt on each of the same ten websites. Each site contributed three checks for delivery, controls and layout, plus six interactions. Perfect means 9/9. In total, 98/200 websites passed (49%) and 1,304/1,800 checks passed (72.4%). The [CSV](small-web.csv) gives per-task points and failure counts.

Cost and agent seconds are totals across ten graded sessions. Seconds include the tools and exclude final grading. Sessions ran concurrently, so timings reflect provider load as well as model speed. Flagged and cleared count attempts that received syntax feedback and those that subsequently saved a script that parsed.

| OpenRouter model | Points / 90 | Perfect / 10 | USD | Seconds | Flagged | Cleared |
|---|---:|---:|---:|---:|---:|---:|
| qwen/qwen4-35b-a3b | 90 | 10 | 0.00556 | 74 | 0 | 0 |
| mistralai/mistral-5-nano | 89 | 9 | 0.00464 | 77 | 0 | 0 |
| openai/gpt-oss-20b | 89 | 9 | 0.00738 | 317 | 0 | 0 |
| openai/gpt-4.1-nano | 87 | 8 | 0.00539 | 71 | 0 | 0 |
| nvidia/nemotron-3.5-lightning | 87 | 8 | 0.00571 | 130 | 0 | 0 |
| openai/gpt-5-nano | 87 | 8 | 0.05461 | 587 | 0 | 0 |
| thinkingmachines/inkling-2-mini | 85 | 9 | 0.03056 | 396 | 0 | 0 |
| mistralai/ministral-8b-2512 | 81 | 6 | 0.00810 | 166 | 1 | 1 |
| amazon/nova-lite-v1 | 72 | 5 | 0.01028 | 161 | 0 | 0 |
| qwen/qwen3.5-9b | 71 | 4 | 0.02060 | 109 | 0 | 0 |
| prism-ml/ternary-bonsai-2-9b | 70 | 3 | 0.01704 | 631 | 0 | 0 |
| qwen/qwen3-14b | 69 | 5 | 0.01454 | 1216 | 0 | 0 |
| amazon/nova-micro-v1 | 67 | 4 | 0.01073 | 140 | 1 | 1 |
| ibm-granite/granite-4.2-8b | 65 | 6 | 0.03210 | 2366 | 0 | 0 |
| mistralai/ministral-3b-2512 | 64 | 3 | 0.00872 | 157 | 2 | 2 |
| liquid/lfm-3-1.7b | 53 | 1 | 0.05188 | 607 | 3 | 1 |
| mistralai/mistral-nemo | 39 | 0 | 0.00259 | 167 | 1 | 1 |
| meta-llama/llama-3.1-8b-instruct | 19 | 0 | 0.03237 | 386 | 1 | 0 |
| cohere/command-r7b-12-2024 | 15 | 0 | 0.00937 | 415 | 2 | 1 |
| google/gemma-3-12b-it | 5 | 0 | 0.00386 | 269 | 0 | 0 |

## What went wrong

- **Syntax errors.** Eleven attempts received parser feedback. Seven subsequently saved valid JavaScript, six ran tests after that repair, three passed a public recheck and one earned 9/9. On ticket routing, Nova Micro corrected the syntax and earned all nine points. On privacy, Mistral Nemo corrected its syntax and passed the public check but finished at 8/9. These counts describe the loop in use. There was no control group with recovery disabled.
- **Missing work.** Fifteen attempts never changed a file. Gemma 3 12B accounted for nine of those. A syntax check cannot help a bot that never saves code.
- **Behavior after the first example.** Of 135 final submissions passing the four public checks, 37 missed at least one later check. Reordering tasks, shopping cart and incident board each had only six perfect submissions out of 20.
- **Running out of time.** Nine attempts hit the five-minute limit, including six Granite submissions. Twenty-one exhausted the turn budget and 16 stalled. The grader still checked whatever was on disk, so a timeout can earn points.

## Method and limits

I randomly drew two [tasks](../office/web/sites.js) without replacement from each level before running any model. The exact IDs are in the CSV. All runs used the plain English requests, one public interaction, the syntax recovery loop, at most 18 turns and 32 tool calls, a 300-second session limit and requested temperature 0.2. A single attempt on ten tasks is a screening sample. One point can change the order of the leaders.

I selected inexpensive text models supporting tools from the [OpenRouter catalog](https://openrouter.ai/api/v1/models), excluding Luna and Haiku. Listed rates were at most $0.15 per million input tokens and $0.40 per million output tokens. The sample includes small dense models, models with a small number of active parameters and hosted models with undisclosed sizes. It is not an exhaustive price ranking.

Gemini 2.5 Flash Lite returned repeated HTTP 502 errors and produced no grade across five interrupted sessions. NVIDIA Nemotron 3.5 Lightning replaced it. Cohere completed a retry after one interrupted session. The provider reported $0.33605 for graded sessions and $0.33745 including interruptions. No function benchmarks were run. The bot made all source changes in each submission.
