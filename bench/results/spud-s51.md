# Sprint 51 · Four interpreters, one ledger

Ten OpenRouter models each got one agent session per interpreter. The agent saw a sample file, the expected output, two read-only tools and the assigned command tool. It could inspect results and revise its command. Nine separate Docker workers then graded the last executed snippet on unseen inputs. All four reference snippets passed 9/9. Returning the entire sample answer each time passed 0/9.

The batch ran from 19:05:14 to 19:14:57 local time on 16 December 2026 with four concurrent slots. One Qwen3 14B Node dispatch returned HTTP 429 before any model output. Its replacement yielded a full recording and is the only Node attempt counted for that model. Total reported usage cost for the 40 completed sessions was $0.06128. They made 256 tool calls. Each model session had an eight-minute ceiling, followed by grading.

| Model | Bash | PowerShell | Python -c | Node -e | Total / 36 | Sum of attempt times including grading |
|---|---:|---:|---:|---:|---:|---:|
| Granite 4.2 8B | 9 | 9 | 9 | 9 | 36 | 156 s |
| Ministral 14B | 9 | 9 | 9 | 9 | 36 | 70 s |
| Qwen3 14B | 9 | 9 | 9 | 9 | 36 | 445 s |
| Ternary Bonsai 2 9B | 9 | 8 | 9 | 9 | 35 | 190 s |
| LFM 3 1.7B | 9 | 1 | 9 | 9 | 28 | 346 s |
| Qwen3.5 9B | 0 | 9 | 9 | 9 | 27 | 201 s |
| Ministral 8B | 1 | 1 | 0 | 9 | 11 | 159 s |
| Qwen3 VL 8B | 1 | 0 | 1 | 9 | 11 | 148 s |
| Gemma 3 12B | 1 | 0 | 0 | 9 | 10 | 129 s |
| Ministral 3B | 8 | 1 | 1 | 0 | 10 | 199 s |
| **Checks passed / 90** | **56** | **47** | **56** | **81** | **240 / 360** | |

| Interpreter | Perfect | Median session | Median including grading |
|---|---:|---:|---:|
| Bash | 5/10 | 18.9 s | 27.7 s |
| PowerShell | 4/10 | 45.1 s | 67.2 s |
| Python -c | 6/10 | 20.1 s | 30.5 s |
| Node -e | 9/10 | 25.4 s | 35.3 s |

## What the recordings show

* Five submitted commands matched the public example and failed at least one hidden check. Qwen3.5 Bash overwrote the unseen ledger with the sample. Gemma and Ministral 8B used the sample directly in Python. A second public file with different values could expose this before the model stops.
* Bonsai PowerShell and Ministral 3B Bash both counted unpaid rows because the substring “paid” matched. Both passed the other eight cases.
* Every 1/9 came solely from the empty-result case. Some programs read stdin even though the task specified a file. A shell exit code and one correct empty result provide weak evidence of a useful implementation.
* Node deserves a second experiment on a different task. The strongest exception is Ministral 3B, which got 8/9 in Bash and 0/9 in Node. Keep the choice configurable. The current results cover one problem per language, one pass and different tool-use trajectories. They cannot establish a general-purpose routing policy.

## Reproduction

Use tag `spud-s51` and run `npm run images`, then `npm run bench:shells` outside CI with a configured local OpenRouter key. The ledger rubric is `shell-v1`. The public [summary](spud-s51-shells.json) includes no prompts, commands, project files or tool output. Private recordings are available in [the installed comparison](https://spudcode.local/#/analytics/shells) on the original machine.
