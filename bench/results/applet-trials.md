# Browser projects · Paired shell trials

OpenRouter · 20 Double Potato candidates · 520 attempts · $1.1665 reported for 2491 of 2536 recorded requests.

Each pairing compares file tools and public examples with the same tools plus Bash. Across 260 complete pairs, offering Bash raised the score in 38, lowered it in 43 and tied in 179. Models actually called Bash in 50 of those pairs. A tie can mean two perfect solutions or two failures.

## Choosing a starting point

For a calculator, start with JavaScript and the supplied controls. The JavaScript function passed every case in 32 attempts. Asking the agent to deliver the HTML form and CSS as well yielded 12 perfect attempts. Each track had 40 attempts. For other tasks, compare the specific rows below. The kiosk in particular did better with Python.

Keep Bash optional. On browser projects alone, file tools scored 1393 of 2160 points and adding Bash scored 1323. Of 92 browser Bash calls, 45 returned exit 127 and 43 of those diagnostics mentioned Node or Python. The editor now supports limited interpreter commands. This experiment did not test that change.

## Results by project

Points are summed over matched attempts, nine per model per condition. Wins and losses refer to offering Bash. Perfect counts both conditions.

| Challenge and target | Pairs | Tools | + Bash | Wins | Ties | Losses | Used Bash | Perfect |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Meeting calculator · Docker Python | 20 | 145 | 163 | 2 | 18 | 0 | 3 | 32 |
| Meeting calculator · HTML / CSS / JavaScript | 20 | 153 | 145 | 2 | 15 | 3 | 2 | 32 |
| Meeting calculator · Meeting form · HTML, CSS and JS | 20 | 63 | 55 | 2 | 16 | 2 | 3 | 12 |
| Meeting calculator · WebAssembly · WAT | 20 | 81 | 80 | 1 | 17 | 2 | 4 | 17 |
| Meeting calculator · Browser Python · Pyodide | 20 | 143 | 130 | 1 | 17 | 2 | 4 | 28 |
| Second Date · HTML / CSS / JavaScript | 20 | 119 | 119 | 4 | 12 | 4 | 2 | 3 |
| Second Date · Browser Python · Pyodide | 20 | 127 | 118 | 3 | 13 | 4 | 6 | 12 |
| Text reader · HTML / CSS / JavaScript | 20 | 113 | 107 | 4 | 9 | 7 | 4 | 15 |
| Text reader · Browser Python · Pyodide | 20 | 99 | 104 | 6 | 10 | 4 | 3 | 11 |
| Password generator · HTML / CSS / JavaScript | 20 | 117 | 126 | 4 | 14 | 2 | 2 | 21 |
| Password generator · Browser Python · Pyodide | 20 | 143 | 130 | 2 | 14 | 4 | 5 | 27 |
| Kiosk blog · HTML / CSS / JavaScript | 20 | 86 | 68 | 4 | 11 | 5 | 2 | 11 |
| Kiosk blog · Browser Python · Pyodide | 20 | 149 | 141 | 3 | 13 | 4 | 10 | 30 |
| Total | 260 | 1538 | 1486 | 38 | 179 | 43 | 50 | 251 |

## Results by model

The five calculator targets get five votes. Use the [individual results](applet-trials.json) for a specific workload. The [previous Docker series](double-potato.md) used different entry points and budgets. Those scores are excluded here.

| Model | Pairs | Tools | + Bash | Perfect | Bash used | Deadlines | USD |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| thinkingmachines/inkling-2-mini | 13 | 117 | 116 | 25 | 8 | 1 | 0.0647 |
| qwen/qwen4-35b-a3b | 13 | 110 | 115 | 21 | 2 | 0 | 0.0173 |
| qwen/qwen3.8-27b | 13 | 117 | 107 | 23 | 6 | 0 | 0.2859 |
| meta/muse-glimmer-30b | 13 | 115 | 107 | 21 | 9 | 0 | 0.1629 |
| google/gemma-4-31b-it | 13 | 94 | 98 | 16 | 2 | 0 | 0.0266 |
| google/gemma-4-26b-a4b-it | 13 | 102 | 88 | 15 | 7 | 0 | 0.0331 |
| nvidia/nemotron-3.5-lightning | 13 | 92 | 92 | 16 | 0 | 0 | 0.0194 |
| openai/gpt-oss-20b | 13 | 95 | 84 | 15 | 0 | 0 | 0.0132 |
| qwen/qwen3.5-35b-a3b | 13 | 87 | 88 | 13 | 1 | 0 | 0.0569 |
| upstage/solar-mini-4-5 | 13 | 100 | 68 | 17 | 3 | 0 | 0.0070 |
| nvidia/nemotron-3-nano-30b-a3b | 13 | 88 | 72 | 14 | 0 | 1 | 0.0807 |
| qwen/qwen3-coder-30b-a3b-instruct | 13 | 80 | 71 | 8 | 1 | 0 | 0.0429 |
| liquid/lfm-2.5-24b-a2b | 13 | 56 | 85 | 10 | 4 | 0 | 0.1967 |
| qwen/qwen3-30b-a3b-instruct-2507 | 13 | 81 | 52 | 8 | 0 | 0 | 0.0177 |
| mistralai/mistral-small-3.2-24b-instruct | 13 | 38 | 66 | 4 | 2 | 0 | 0.0190 |
| z-ai/glm-4.7-flash | 13 | 37 | 64 | 5 | 3 | 9 | 0.0668 |
| qwen/qwen3-32b | 13 | 45 | 56 | 10 | 0 | 18 | 0.0257 |
| prism-ml/ternary-bonsai-2-27b | 13 | 62 | 36 | 10 | 1 | 18 | 0.0225 |
| mistralai/mistral-nemo | 13 | 22 | 21 | 0 | 1 | 1 | 0.0037 |
| google/gemma-3-27b-it | 13 | 0 | 0 | 0 | 0 | 0 | 0.0036 |

## Method and limitations

- Each trial used the SpudCode Session harness with a fresh starter, eight model turns, sixteen tool calls and 150 seconds. Alternating model positions reversed which arm came first. One trial per arm, without fixed sampling seeds. Treat differences as exploratory.
- The original Docker CLI and kiosk tasks became functions of JSON or text. Second Date retained its transcript grader. The reader uses explicit bookmark state, the kiosk uses post arrays and the password task checks policy and variation. The JavaScript function track grades logic alone. The meeting form also requires styled markup, labeled controls and a working submission through the supplied event handler.
- Browser code ran in local Chrome workers. Browser Bash offered virtual file utilities, without Python or Node executables. Docker used its installed shell. Only file tools saved edits. Scores compare the entire offered menu, including the extra prompt text.
- The grader saw the final files after the session, including 48 deadlines. Missing submissions and broken code score zero. 0 unavailable attempts are excluded from paired scores. Provider charges may be incomplete for interrupted requests.
- The original form check required an output inside the form. A local replay accepted a separate output and submit inputs. 3 form scores changed. The model saw the original diagnostics. Regrading cannot restore its spent turns.
- Local replay also checked 3 submissions after browser interruptions or Python worker timeouts. This changed the grade for 1 of them. The JSON retains each original score as `prior` when reviewed.
- The raw traces and generated files remain private. The [campaign driver](../applets.js), [grader](../applet-grader.js) and [project contracts](../../ui/applets.js) describe the experiment.

## Runtime observations

Each observation is a median of per-attempt medians for successful runtime loads. These include initialization and app work under concurrent benchmark load. Decoded asset bytes measure resources loaded by the worker. They cannot tell us total RAM or network traffic.

| Runtime | Attempts with timing | Median worker ms | Decoded asset bytes |
| --- | ---: | ---: | ---: |
| WABT | 25 | 133 | 690700 |
| Pyodide | 192 | 6435 | 12262929 |
