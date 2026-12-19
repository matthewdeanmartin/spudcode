# JavaScript diagnostics on ten office websites

The same ten models passed **57 of 100 websites**, up from 53. Total
points rose from 646 to 676 out of 900. Of the 100 model and task pairs,
22 improved, 66 tied and 12 declined. The rerun cost $0.06649, compared
with $0.06134 previously. There were no interrupted sessions.

In Analytics select **Campaign · ESLint · 10 websites · Qngokc** and open
**Combined frontier**. The [CSV](lint-web.csv) contains each new task
score, prior totals, tool usage and costs.

| Model | Previous points | New points | Previous perfect | New perfect |
|---|---:|---:|---:|---:|
| Qwen4 35B-A3B | 90 | 90 | 10 | 10 |
| GPT-OSS 20B | 89 | 90 | 9 | 10 |
| GPT-4.1 Nano | 87 | 90 | 8 | 10 |
| Mistral 5 Nano | 89 | 89 | 9 | 9 |
| Ministral 8B | 81 | 83 | 6 | 5 |
| Ministral 3B | 64 | 74 | 3 | 4 |
| Nemotron 3.5 Lightning | 87 | 68 | 8 | 6 |
| Mistral Nemo | 39 | 40 | 0 | 0 |
| Command R7B | 15 | 38 | 0 | 2 |
| Gemma 3 12B | 5 | 14 | 0 | 1 |

## What happened during recovery

The agent saw the optional tools in 40 attempts and used at least one
in 26. It tried `interact` in 24 attempts and `lint_js` in five. Fifteen
attempts had at least one interaction that ran without an error. A tool
call can succeed even when the website has the wrong behavior.

Automatic ESLint feedback appeared in two attempts. On the incident board,
Ministral 3B got a warning at app.js line 46 for assigning to the constant
`tickets`. Its first patch failed. It rewrote the file, passed the public
test and earned 9/9. Command R7B received the same kind of warning four
times for `incidentList` on that task and earned 2/9.

On the stock cart, Ministral 3B again earned 3/9. Its new implementation
computed the public total but showed “A 2 $10” when the requested output
was “10”. In a separate offline scan ESLint identified the previous run's
undefined `product` at app.js line 16. No saved submission was modified.

After the paid run, the tool was updated to list available IDs when a
target is missing, report computed font size and list and table counts
for the result, and replace an irrelevant shell hint. These changes were
tested offline only.

## Comparison limits

The selection retained the ten lowest total costs for graded sessions in
the [previous campaign](small-web.md). The models faced the same ten tasks,
one run each, with the same public example, hidden interactions and limits.
The new harness added ESLint, optional inspection and more precise failure
messages together. Results vary by generation and provider. This sample
cannot isolate the contribution of any single change.
