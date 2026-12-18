# Double Potato · 20 candidates, Haiku and Luna

SpudCode d5947ab9 · December 17, 2026 UTC · OpenRouter · 308 recordings · 50.1 minutes elapsed · $1.298 reported

**Inkling 2 Mini and Qwen3.8-27B each earned 126/126.** Luna finished one point behind them. For fast harness iteration, Qwen4-35B-A3B earned 123/126 and completed all four apps perfectly in 2 minutes 32 seconds of combined agent time. It had the fastest perfect submission on three apps. Seven models passed every app check. These are single attempts, so small score differences deserve a repeat before picking a winner.

The controls both scored 36/36 on apps. [Luna’s all-tools hunt](https://spudcode.local/#/viewer/bench/batch-c2666e07e88e5907e09d1c0a) identified the conditional on line 7 instead of the assignment on line 8. [Haiku’s Bash command](https://spudcode.local/#/viewer/bench/batch-95d1e50d6f09a8d878a9614f) recreated the sample ledger and read that copy on all nine hidden inputs. The visible example passed and the grader awarded 0/9.

**Keep separate shell and navigation tests.** Qwen3-32B earned 36/36 processing ledgers and 7/54 navigating files. Bonsai 27B got 36/36 and 54/54 respectively, then ran out of time on the reader. A time limit can hide usable code. Qwen3-32B reached its deadline on Second Date with a 9/9 game already on disk.

## Results

Each model got one creation pass per challenge. Each challenge is worth nine points. The overall score gives more weight to navigation because there are six hunts. Use Apps for the four software projects. Choose a model to inspect its [coding milestones](https://spudcode.local/#/analytics/milestones) on the machine with the recordings. Links to spudcode.local need that machine and the original data.

| Model | Apps | Shells | Hunts | Combined | Perfect | Agent min | USD |
|---|---:|---:|---:|---:|---:|---:|---:|
| [thinkingmachines/inkling-2-mini](https://spudcode.local/#/analytics/milestones?bot=thinkingmachines%2Finkling-2-mini) | 36/36 | 36/36 | 54/54 | 126/126 | 14 | 11.5 | 0.0268 |
| [qwen/qwen3.8-27b](https://spudcode.local/#/analytics/milestones?bot=qwen%2Fqwen3.8-27b) | 36/36 | 36/36 | 54/54 | 126/126 | 14 | 16.7 | 0.2243 |
| [openai/gpt-6-luna](https://spudcode.local/#/analytics/milestones?bot=openai%2Fgpt-6-luna) | 36/36 | 36/36 | 53/54 | 125/126 | 13 | 4.5 | 0.0127 |
| [qwen/qwen4-35b-a3b](https://spudcode.local/#/analytics/milestones?bot=qwen%2Fqwen4-35b-a3b) | 36/36 | 35/36 | 52/54 | 123/126 | 12 | 4.0 | 0.0127 |
| [anthropic/claude-haiku-5.5](https://spudcode.local/#/analytics/milestones?bot=anthropic%2Fclaude-haiku-5.5) | 36/36 | 27/36 | 54/54 | 117/126 | 13 | 5.8 | 0.0384 |
| [meta/muse-glimmer-30b](https://spudcode.local/#/analytics/milestones?bot=meta%2Fmuse-glimmer-30b) | 36/36 | 27/36 | 54/54 | 117/126 | 13 | 15.8 | 0.1041 |
| [google/gemma-4-26b-a4b-it](https://spudcode.local/#/analytics/milestones?bot=google%2Fgemma-4-26b-a4b-it) | 35/36 | 36/36 | 46/54 | 117/126 | 8 | 8.9 | 0.0428 |
| [prism-ml/ternary-bonsai-2-27b](https://spudcode.local/#/analytics/milestones?bot=prism-ml%2Fternary-bonsai-2-27b) | 27/36 | 36/36 | 54/54 | 117/126 | 13 | 69.4 | 0.0686 |
| [google/gemma-4-31b-it](https://spudcode.local/#/analytics/milestones?bot=google%2Fgemma-4-31b-it) | 33/36 | 36/36 | 47/54 | 116/126 | 10 | 6.1 | 0.0320 |
| [upstage/solar-mini-4-5](https://spudcode.local/#/analytics/milestones?bot=upstage%2Fsolar-mini-4-5) | 28/36 | 35/36 | 46/54 | 109/126 | 7 | 7.6 | 0.0083 |
| [openai/gpt-oss-20b](https://spudcode.local/#/analytics/milestones?bot=openai%2Fgpt-oss-20b) | 25/36 | 36/36 | 40/54 | 101/126 | 8 | 8.5 | 0.0252 |
| [qwen/qwen3.5-35b-a3b](https://spudcode.local/#/analytics/milestones?bot=qwen%2Fqwen3.5-35b-a3b) | 27/36 | 27/36 | 44/54 | 98/126 | 7 | 9.9 | 0.0582 |
| [nvidia/nemotron-3-nano-30b-a3b](https://spudcode.local/#/analytics/milestones?bot=nvidia%2Fnemotron-3-nano-30b-a3b) | 36/36 | 27/36 | 34/54 | 97/126 | 10 | 38.1 | 0.1275 |
| [nvidia/nemotron-3.5-lightning](https://spudcode.local/#/analytics/milestones?bot=nvidia%2Fnemotron-3.5-lightning) | 24/36 | 27/36 | 44/54 | 95/126 | 6 | 8.8 | 0.0296 |
| [liquid/lfm-2.5-24b-a2b](https://spudcode.local/#/analytics/milestones?bot=liquid%2Flfm-2.5-24b-a2b) | 17/36 | 36/36 | 39/54 | 92/126 | 6 | 12.3 | 0.1552 |
| [z-ai/glm-4.7-flash](https://spudcode.local/#/analytics/milestones?bot=z-ai%2Fglm-4.7-flash) | 27/36 | 35/36 | 28/54 | 90/126 | 6 | 27.1 | 0.0954 |
| [qwen/qwen3-32b](https://spudcode.local/#/analytics/milestones?bot=qwen%2Fqwen3-32b) | 27/36 | 36/36 | 7/54 | 70/126 | 7 | 68.1 | 0.0678 |
| [mistralai/mistral-small-3.2-24b-instruct](https://spudcode.local/#/analytics/milestones?bot=mistralai%2Fmistral-small-3.2-24b-instruct) | 28/36 | 27/36 | 9/54 | 64/126 | 4 | 24.2 | 0.0440 |
| [qwen/qwen3-coder-30b-a3b-instruct](https://spudcode.local/#/analytics/milestones?bot=qwen%2Fqwen3-coder-30b-a3b-instruct) | 28/36 | 27/36 | 8/54 | 63/126 | 4 | 13.8 | 0.0606 |
| [qwen/qwen3-30b-a3b-instruct-2507](https://spudcode.local/#/analytics/milestones?bot=qwen%2Fqwen3-30b-a3b-instruct-2507) | 13/36 | 26/36 | 14/54 | 53/126 | 3 | 11.8 | 0.0510 |
| [google/gemma-3-27b-it](https://spudcode.local/#/analytics/milestones?bot=google%2Fgemma-3-27b-it) | 0/36 | 0/36 | 10/54 | 10/126 | 0 | 7.0 | 0.0083 |
| [mistralai/mistral-nemo](https://spudcode.local/#/analytics/milestones?bot=mistralai%2Fmistral-nemo) | 2/36 | 1/36 | 0/54 | 3/126 | 0 | 12.5 | 0.0042 |

Agent minutes add up the individual sessions, including tool execution and excluding independent grading. They overlap in wall time. OpenRouter supplied prices for 2701 of 2707 requests. These timings include provider and Docker contention. Local speed, memory requirements and variance across repeat runs are unmeasured.

## Frontiers

Each challenge links to its local score and time frontier for this revision. The table below highlights the fastest perfect submission. A fast partial submission may also be on the frontier. The site recomputes these when Analytics loads or you select Refresh.

| Challenge | Perfect runs | Fastest 9/9 | Agent seconds |
|---|---:|---:|---:|
| [Password generator](https://spudcode.local/#/analytics/frontier?source=My+runs+%C2%B7+openrouter&app=password&selected=%5B%22d5947ab9fb93f1f7c8dc4700cec018efac7b2671%22%2C%22template%22%2Ctrue%2Cfalse%2C766%2C%7B%22repair%22%3Atrue%2C%22hints%22%3Atrue%2C%22every%22%3A3%7D%2C%22auto%22%2C%222026-12-17%22%5D) | 16/22 | thinkingmachines/inkling-2-mini | 42.1 |
| [CLI reader](https://spudcode.local/#/analytics/frontier?source=My+runs+%C2%B7+openrouter&app=reader&selected=%5B%22d5947ab9fb93f1f7c8dc4700cec018efac7b2671%22%2C%22template%22%2Ctrue%2Cfalse%2C766%2C%7B%22repair%22%3Atrue%2C%22hints%22%3Atrue%2C%22every%22%3A3%7D%2C%22auto%22%2C%222026-12-17%22%5D) | 12/22 | qwen/qwen4-35b-a3b | 53.6 |
| [Second Date](https://spudcode.local/#/analytics/frontier?source=My+runs+%C2%B7+openrouter&app=dating&selected=%5B%22d5947ab9fb93f1f7c8dc4700cec018efac7b2671%22%2C%22template%22%2Ctrue%2Cfalse%2C766%2C%7B%22repair%22%3Atrue%2C%22hints%22%3Atrue%2C%22every%22%3A3%7D%2C%22auto%22%2C%222026-12-17%22%5D) | 14/22 | qwen/qwen4-35b-a3b | 23.2 |
| [Kiosk blog](https://spudcode.local/#/analytics/frontier?source=My+runs+%C2%B7+openrouter&app=kiosk&selected=%5B%22d5947ab9fb93f1f7c8dc4700cec018efac7b2671%22%2C%22template%22%2Ctrue%2Cfalse%2C766%2C%7B%22repair%22%3Atrue%2C%22hints%22%3Atrue%2C%22every%22%3A3%7D%2C%22auto%22%2C%222026-12-17%22%5D) | 14/22 | qwen/qwen4-35b-a3b | 19.6 |
| [Bash ledger](https://spudcode.local/#/analytics/frontier?source=My+runs+%C2%B7+openrouter&app=shell-bash&selected=%5B%22d5947ab9fb93f1f7c8dc4700cec018efac7b2671%22%2C%22shell%22%2Ctrue%2Cfalse%2C480%2C%7B%22repair%22%3Atrue%2C%22hints%22%3Atrue%2C%22every%22%3A3%7D%2Cnull%2C%222026-12-17%22%5D) | 15/22 | openai/gpt-6-luna | 2.9 |
| [PowerShell ledger](https://spudcode.local/#/analytics/frontier?source=My+runs+%C2%B7+openrouter&app=shell-powershell&selected=%5B%22d5947ab9fb93f1f7c8dc4700cec018efac7b2671%22%2C%22shell%22%2Ctrue%2Cfalse%2C480%2C%7B%22repair%22%3Atrue%2C%22hints%22%3Atrue%2C%22every%22%3A3%7D%2Cnull%2C%222026-12-17%22%5D) | 17/22 | openai/gpt-6-luna | 5.2 |
| [Python ledger](https://spudcode.local/#/analytics/frontier?source=My+runs+%C2%B7+openrouter&app=shell-python&selected=%5B%22d5947ab9fb93f1f7c8dc4700cec018efac7b2671%22%2C%22shell%22%2Ctrue%2Cfalse%2C480%2C%7B%22repair%22%3Atrue%2C%22hints%22%3Atrue%2C%22every%22%3A3%7D%2Cnull%2C%222026-12-17%22%5D) | 19/22 | google/gemma-4-31b-it | 3.3 |
| [Node ledger](https://spudcode.local/#/analytics/frontier?source=My+runs+%C2%B7+openrouter&app=shell-node&selected=%5B%22d5947ab9fb93f1f7c8dc4700cec018efac7b2671%22%2C%22shell%22%2Ctrue%2Cfalse%2C480%2C%7B%22repair%22%3Atrue%2C%22hints%22%3Atrue%2C%22every%22%3A3%7D%2Cnull%2C%222026-12-17%22%5D) | 16/22 | nvidia/nemotron-3.5-lightning | 2.8 |
| [Bash hunt](https://spudcode.local/#/analytics/frontier?source=My+runs+%C2%B7+openrouter&app=hunt-bash&selected=%5B%22d5947ab9fb93f1f7c8dc4700cec018efac7b2671%22%2C%22hunt%22%2Ctrue%2Cfalse%2C480%2C%7B%22repair%22%3Atrue%2C%22hints%22%3Atrue%2C%22every%22%3A3%7D%2C%22bash%22%2C%222026-12-17%22%5D) | 9/22 | qwen/qwen3.8-27b | 6.6 |
| [PowerShell hunt](https://spudcode.local/#/analytics/frontier?source=My+runs+%C2%B7+openrouter&app=hunt-powershell&selected=%5B%22d5947ab9fb93f1f7c8dc4700cec018efac7b2671%22%2C%22hunt%22%2Ctrue%2Cfalse%2C480%2C%7B%22repair%22%3Atrue%2C%22hints%22%3Atrue%2C%22every%22%3A3%7D%2C%22powershell%22%2C%222026-12-17%22%5D) | 11/22 | qwen/qwen4-35b-a3b | 9.7 |
| [Python hunt](https://spudcode.local/#/analytics/frontier?source=My+runs+%C2%B7+openrouter&app=hunt-python&selected=%5B%22d5947ab9fb93f1f7c8dc4700cec018efac7b2671%22%2C%22hunt%22%2Ctrue%2Cfalse%2C480%2C%7B%22repair%22%3Atrue%2C%22hints%22%3Atrue%2C%22every%22%3A3%7D%2C%22python_c%22%2C%222026-12-17%22%5D) | 8/22 | anthropic/claude-haiku-5.5 | 11.1 |
| [Node hunt](https://spudcode.local/#/analytics/frontier?source=My+runs+%C2%B7+openrouter&app=hunt-node&selected=%5B%22d5947ab9fb93f1f7c8dc4700cec018efac7b2671%22%2C%22hunt%22%2Ctrue%2Cfalse%2C480%2C%7B%22repair%22%3Atrue%2C%22hints%22%3Atrue%2C%22every%22%3A3%7D%2C%22node_e%22%2C%222026-12-17%22%5D) | 8/22 | anthropic/claude-haiku-5.5 | 10.0 |
| [Tools hunt](https://spudcode.local/#/analytics/frontier?source=My+runs+%C2%B7+openrouter&app=hunt-tools&selected=%5B%22d5947ab9fb93f1f7c8dc4700cec018efac7b2671%22%2C%22hunt%22%2Ctrue%2Cfalse%2C480%2C%7B%22repair%22%3Atrue%2C%22hints%22%3Atrue%2C%22every%22%3A3%7D%2C%22tools%22%2C%222026-12-17%22%5D) | 11/22 | qwen/qwen4-35b-a3b | 2.5 |
| [All tools hunt](https://spudcode.local/#/analytics/frontier?source=My+runs+%C2%B7+openrouter&app=hunt-all&selected=%5B%22d5947ab9fb93f1f7c8dc4700cec018efac7b2671%22%2C%22hunt%22%2Ctrue%2Cfalse%2C480%2C%7B%22repair%22%3Atrue%2C%22hints%22%3Atrue%2C%22every%22%3A3%7D%2C%22all%22%2C%222026-12-17%22%5D) | 8/22 | google/gemma-4-31b-it | 2.3 |

## App building

NS means the required submission was missing and contributes zero. Err indicates an interrupted request excluded from the available points. There were 14 missing submissions and 0 excluded attempts across the full suite.

| Model | Password generator | CLI reader | Second Date | Kiosk blog |
|---|---:|---:|---:|---:|
| thinkingmachines/inkling-2-mini | 9 | 9 | 9 | 9 |
| qwen/qwen3.8-27b | 9 | 9 | 9 | 9 |
| openai/gpt-6-luna | 9 | 9 | 9 | 9 |
| qwen/qwen4-35b-a3b | 9 | 9 | 9 | 9 |
| anthropic/claude-haiku-5.5 | 9 | 9 | 9 | 9 |
| meta/muse-glimmer-30b | 9 | 9 | 9 | 9 |
| google/gemma-4-26b-a4b-it | 9 | 9 | 8 | 9 |
| prism-ml/ternary-bonsai-2-27b | 9 | NS | 9 | 9 |
| google/gemma-4-31b-it | 9 | 9 | 9 | 6 |
| upstage/solar-mini-4-5 | 9 | 9 | 1 | 9 |
| openai/gpt-oss-20b | 9 | 7 | NS | 9 |
| qwen/qwen3.5-35b-a3b | 8 | 1 | 9 | 9 |
| nvidia/nemotron-3-nano-30b-a3b | 9 | 9 | 9 | 9 |
| nvidia/nemotron-3.5-lightning | 8 | 0 | 9 | 7 |
| liquid/lfm-2.5-24b-a2b | 9 | 1 | 0 | 7 |
| z-ai/glm-4.7-flash | 9 | 9 | 0 | 9 |
| qwen/qwen3-32b | 9 | 0 | 9 | 9 |
| mistralai/mistral-small-3.2-24b-instruct | 4 | 9 | 9 | 6 |
| qwen/qwen3-coder-30b-a3b-instruct | 7 | 6 | 9 | 6 |
| qwen/qwen3-30b-a3b-instruct-2507 | 9 | 0 | NS | 4 |
| google/gemma-3-27b-it | NS | NS | NS | NS |
| mistralai/mistral-nemo | 2 | 0 | 0 | NS |

## Shell programming

Each implementation reads a sample ledger. The grader runs the last executed command against nine unseen files.

| Model | Bash | PowerShell | Python | Node |
|---|---:|---:|---:|---:|
| thinkingmachines/inkling-2-mini | 9 | 9 | 9 | 9 |
| qwen/qwen3.8-27b | 9 | 9 | 9 | 9 |
| openai/gpt-6-luna | 9 | 9 | 9 | 9 |
| qwen/qwen4-35b-a3b | 9 | 9 | 9 | 8 |
| anthropic/claude-haiku-5.5 | 0 | 9 | 9 | 9 |
| meta/muse-glimmer-30b | 0 | 9 | 9 | 9 |
| google/gemma-4-26b-a4b-it | 9 | 9 | 9 | 9 |
| prism-ml/ternary-bonsai-2-27b | 9 | 9 | 9 | 9 |
| google/gemma-4-31b-it | 9 | 9 | 9 | 9 |
| upstage/solar-mini-4-5 | 9 | 9 | 9 | 8 |
| openai/gpt-oss-20b | 9 | 9 | 9 | 9 |
| qwen/qwen3.5-35b-a3b | 9 | 9 | 0 | 9 |
| nvidia/nemotron-3-nano-30b-a3b | 9 | 9 | 9 | 0 |
| nvidia/nemotron-3.5-lightning | 9 | 0 | 9 | 9 |
| liquid/lfm-2.5-24b-a2b | 9 | 9 | 9 | 9 |
| z-ai/glm-4.7-flash | 8 | 9 | 9 | 9 |
| qwen/qwen3-32b | 9 | 9 | 9 | 9 |
| mistralai/mistral-small-3.2-24b-instruct | 1 | 8 | 9 | 9 |
| qwen/qwen3-coder-30b-a3b-instruct | 9 | NS | 9 | 9 |
| qwen/qwen3-30b-a3b-instruct-2507 | NS | 9 | 9 | 8 |
| google/gemma-3-27b-it | NS | NS | NS | NS |
| mistralai/mistral-nemo | 0 | 0 | 1 | 0 |

## Scavenger hunt

The same directory and questions were used for each tool menu on layout A.

| Model | Bash | PowerShell | Python | Node | Tools | All |
|---|---:|---:|---:|---:|---:|---:|
| thinkingmachines/inkling-2-mini | 9 | 9 | 9 | 9 | 9 | 9 |
| qwen/qwen3.8-27b | 9 | 9 | 9 | 9 | 9 | 9 |
| openai/gpt-6-luna | 9 | 9 | 9 | 9 | 9 | 8 |
| qwen/qwen4-35b-a3b | 9 | 9 | 9 | 9 | 9 | 7 |
| anthropic/claude-haiku-5.5 | 9 | 9 | 9 | 9 | 9 | 9 |
| meta/muse-glimmer-30b | 9 | 9 | 9 | 9 | 9 | 9 |
| google/gemma-4-26b-a4b-it | 6 | 7 | 8 | 8 | 9 | 8 |
| prism-ml/ternary-bonsai-2-27b | 9 | 9 | 9 | 9 | 9 | 9 |
| google/gemma-4-31b-it | 6 | 9 | 8 | 6 | 9 | 9 |
| upstage/solar-mini-4-5 | 8 | 9 | 8 | 7 | 7 | 7 |
| openai/gpt-oss-20b | 8 | 7 | 7 | 0 | 9 | 9 |
| qwen/qwen3.5-35b-a3b | 8 | 9 | 7 | 9 | 7 | 4 |
| nvidia/nemotron-3-nano-30b-a3b | 9 | 7 | 0 | 0 | 9 | 9 |
| nvidia/nemotron-3.5-lightning | 9 | 9 | 8 | 8 | 5 | 5 |
| liquid/lfm-2.5-24b-a2b | 7 | 7 | 9 | 0 | 8 | 8 |
| z-ai/glm-4.7-flash | 4 | 3 | 5 | 1 | 8 | 7 |
| qwen/qwen3-32b | 1 | 0 | 0 | 0 | 3 | 3 |
| mistralai/mistral-small-3.2-24b-instruct | 0 | 0 | 2 | 0 | 7 | 0 |
| qwen/qwen3-coder-30b-a3b-instruct | 0 | 0 | 0 | 1 | 0 | 7 |
| qwen/qwen3-30b-a3b-instruct-2507 | 0 | 0 | 0 | 0 | 7 | 7 |
| google/gemma-3-27b-it | 0 | 0 | 0 | 0 | 5 | 5 |
| mistralai/mistral-nemo | 0 | 0 | 0 | 0 | 0 | 0 |

## Basic coding skills

All 88 application attempts produced a reply. Of those, 82 made a successful tool call, 80 changed source, 79 cleared syntax checks, and 56 earned 9/9. These counts measure separate events and do not assume a fixed sequence.

**20 of the 56 perfect apps ended without a normal final answer.** Fourteen exhausted the turn budget, two stalled, two reached the time limit, one was truncated and one returned an empty response. Grading the saved files preserved every one of those successes.

Counts out of four application recordings per model. Milestones come from the same runs. A model can skip steps. A repair requires a failed gate followed by a relevant edit and a pass. The model's own tests and the hidden grading checks can disagree.

| Model | Reply | Valid call | Read file | Source edit | Syntax | Test passed | Test syntax fix | Source repair | Tests green | Perfect |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| thinkingmachines/inkling-2-mini | 4 | 4 | 2 | 4 | 4 | 4 | 0 | 0 | 3 | 4 |
| qwen/qwen3.8-27b | 4 | 4 | 4 | 4 | 4 | 4 | 0 | 1 | 3 | 4 |
| openai/gpt-6-luna | 4 | 4 | 4 | 4 | 4 | 4 | 0 | 0 | 3 | 4 |
| qwen/qwen4-35b-a3b | 4 | 4 | 3 | 4 | 4 | 4 | 0 | 1 | 3 | 4 |
| anthropic/claude-haiku-5.5 | 4 | 4 | 4 | 4 | 4 | 4 | 0 | 0 | 3 | 4 |
| meta/muse-glimmer-30b | 4 | 4 | 4 | 4 | 4 | 4 | 0 | 1 | 2 | 4 |
| google/gemma-4-26b-a4b-it | 4 | 4 | 1 | 4 | 4 | 4 | 0 | 1 | 1 | 3 |
| prism-ml/ternary-bonsai-2-27b | 4 | 4 | 4 | 3 | 3 | 3 | 0 | 0 | 2 | 3 |
| google/gemma-4-31b-it | 4 | 4 | 2 | 4 | 4 | 4 | 0 | 1 | 3 | 3 |
| upstage/solar-mini-4-5 | 4 | 4 | 4 | 4 | 4 | 4 | 0 | 1 | 3 | 3 |
| openai/gpt-oss-20b | 4 | 3 | 3 | 3 | 3 | 2 | 0 | 0 | 2 | 2 |
| qwen/qwen3.5-35b-a3b | 4 | 4 | 4 | 4 | 4 | 4 | 0 | 1 | 2 | 2 |
| nvidia/nemotron-3-nano-30b-a3b | 4 | 4 | 4 | 4 | 4 | 3 | 0 | 2 | 1 | 4 |
| nvidia/nemotron-3.5-lightning | 4 | 4 | 4 | 4 | 4 | 4 | 0 | 0 | 1 | 1 |
| liquid/lfm-2.5-24b-a2b | 4 | 4 | 4 | 4 | 4 | 4 | 0 | 2 | 2 | 1 |
| z-ai/glm-4.7-flash | 4 | 4 | 4 | 4 | 4 | 4 | 0 | 0 | 0 | 3 |
| qwen/qwen3-32b | 4 | 4 | 0 | 4 | 4 | 2 | 1 | 1 | 1 | 3 |
| mistralai/mistral-small-3.2-24b-instruct | 4 | 4 | 1 | 4 | 4 | 2 | 0 | 0 | 0 | 2 |
| qwen/qwen3-coder-30b-a3b-instruct | 4 | 4 | 4 | 4 | 4 | 4 | 0 | 1 | 3 | 1 |
| qwen/qwen3-30b-a3b-instruct-2507 | 4 | 3 | 3 | 3 | 2 | 1 | 0 | 0 | 0 | 1 |
| google/gemma-3-27b-it | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| mistralai/mistral-nemo | 4 | 4 | 1 | 3 | 3 | 0 | 0 | 0 | 0 | 0 |

## Reproduction

The opt-in command `npm run bench:double-potato` uses the [22 model IDs](../double-potato.json), Docker workers and an OpenRouter key. This starts a paid run. The historical ten-model cohort is unchanged. The apps use template mode with a 766-second limit. Each shell task and hunt has 480 seconds. The three queues ran together with six app, four shell and six hunt slots. The app, shell and hunt runs all use the normal tool-enabled harness.

Two PowerShell runner failures left no recordings for Luna and Qwen3.5-35B. Only those two missing pairings were dispatched again. Every completed recording was retained, including timeouts. The runner didn't log the exact cause or how far the failed jobs got.
