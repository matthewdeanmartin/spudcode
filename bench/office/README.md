# Office tasks for small models

These 25 problems target Qwen2.5-Coder 1.5B Instruct and Liquid LFM3 1.7B.
Each one asks for a synchronous JavaScript function in the SpudCode web
sandbox. The browser supplies the controls. The model edits app.js without
Bash, packages, a DOM or a server. All names and business rules are fictional.

## Task catalog

| Level | Tasks in order |
| --- | --- |
| 1 · Basic arithmetic | Raise, PTO remaining, minutes worked, paper packs, mileage |
| 2 · Conditions and totals | Receipts, quota days, PTO accrual, overtime, late invoices |
| 3 · Data cleanup | Mailing list, badges, lunch survey, pasted amounts, restocking |
| 4 · Comparing records | Department totals, missing timesheets, priority inbox, PTO calendar, room conflicts |
| 5 · Multiple rules | PTO ledger, daily meal cap, partial payments, desk coverage, budget overruns |

Levels describe intended difficulty. They have not been calibrated against
model results. Keep short tasks near the beginning so that a failure to use
tools is visible even on simple arithmetic.

## Adding or changing a task

Edit [tasks.json](tasks.json). Each row has an id, level, title, prompt,
one public example and five hidden cases. Each case is an input and expected
output pair. Inputs follow the stated contract. Money is in integer cents
unless the prompt specifies dollars. Dates use integer offsets.

[run.js](run.js) passes only the prompt and public example to a fresh
custom web project. Every task gets the same instruction.

> Call write_file now to save the complete function main(data) in app.js. Then call run_tests.

This measures implementation with tool guidance. It supplies no solution
algorithm. To use a task manually, copy its prompt and example into a custom
JavaScript function project. Keep the hidden cases out of the project.

## Running later

Use the browser dependencies in the [setup guide](../../docs/install.md).
Run from the repo root. Supply the local model ID exactly as served.
The local example assumes a server on port 8080 with the alias qwen15.
Use a fresh output filename per run. The second command uses paid OpenRouter
requests with SpudCode's configured credentials.

~~~powershell
node bench/office/run.js http://127.0.0.1:8080/v1 qwen15 .smallcode/office-qwen.jsonl
node bench/office/run.js openrouter liquid/lfm-3-1.7b .smallcode/office-liquid.jsonl
~~~

Append one or more task IDs to select a subset, for example
`raise pto-left pto-ledger`. Without IDs the runner attempts all 25
in catalog order. Both models can also use local endpoints. Keep raw JSONL
in an ignored directory such as .smallcode. Record provider, quantization
and context alongside the results when comparing local and hosted runs.

## Reading results

Each task has a 150-second agent budget, eight turns, 16 tool calls and
temperature 0.2. Grading runs separately on the final saved file.
Each input runs independently in the browser worker. Objects compare by
key and value, arrays by position. An unchanged starter gets zero credit.

* Count changed files out of 25 to measure delivery. Inspect calls and
  events for sessions that only discussed the work.
* Count hiddenPassed out of 125 across a complete suite. A public example
  alone cannot earn hidden credit.
* Count pass out of 25 for solutions that satisfy all six cases. The first
  entry in checks is the public example, followed by hidden cases in order.
* Review reason and elapsedMs separately. A deadline can leave a working
  file. Session errors stop the batch, so report how many tasks ran.
