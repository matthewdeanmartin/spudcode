# Office JavaScript · Liquid LFM3 1.7B

Across 25 tasks and two fresh attempts each, the model saved code in all 50
sessions. It solved 23 tasks twice under the original rubric. The most
consistent miss was treating one holiday as a weekly recurring event.

| Measure | Attempt 1 | Attempt 2 | Combined |
|---|---:|---:|---:|
| All six original cases passed | 24/25 | 23/25 | 47/50 |
| Original hidden cases passed | 123/125 | 122/125 | 245/250 |
| All nine replay cases passed | 24/25 | 22/25 | 46/50 |
| Tool calls | 94 | 88 | 182 |

The [suite](../office/tasks.json) supplied one public example per task. The
[review](../office/review.js) reproduced all 300 original case outcomes
in fresh browser workers. Three [additional cases](../office/supplement.js)
per task bring the replay grade to nine points. These were added for
review and carry no weight in the original score. The replays passed
440/450 checks. No hidden inputs were sent to the model.

## Review the four imperfect recordings

In the installed app open **Analytics → Recordings**. Select either
**Campaign · Office · Liquid 1.7B · attempt 1** or **attempt 2**.
The task names below use the same office- prefix as the recordings.
Use **Read transcript** for calls and results or **Open artifact** for code.

* **office-pto-calendar, both attempts, 6/9 each.** Both solutions reduced
  holiday offsets modulo seven before storing them. The nine-day case
  expected five workdays and got four. The 14-day case expected seven and
  got six. Both passed the short public example.
* **office-paste-column, attempt 2, 6/9.** The expression
  `replace(/[$,]/, '')` removed only the first match. The comma remained
  in `1,200`, so numeric conversion returned NaN. The agent saw null in the
  JSON diagnostic. It ran the same failing test three times on unchanged
  code and stalled. The review confirmed NaN directly in the worker.
* **office-pto-accrual, attempt 2, 8/9.** The original six checks passed.
  A supplemental case set cap to zero. The expression `data.cap || Infinity`
  replaced zero with infinity, allowing two hours to accrue.

## Harness experiments worth testing

1. **Report JavaScript values accurately.** Before JSON serialization,
   distinguish NaN, infinities, undefined and null in public failures.
   Show the failing public input, expected type and actual type. When a
   numeric conversion fails after a single regex replacement, suggest
   checking whether every match should be replaced.
2. **Change the retry loop.** After two identical public failures on
   the same source hash, ask for a specific edit or a new diagnostic.
   Reuse the previous result for another identical deterministic test
   request. Permit a rerun after an edit or for nondeterministic tests.
3. **Try one boundary review before finishing.** Ask for a counterexample
   involving valid zero values or the same position in a second cycle.
   For JavaScript, flag a numeric default using || when zero may be valid.
   Ask the model to justify the default before suggesting ??. Avoid
   automatic rewrites. Keep hidden fixtures out of the feedback loop.
4. **Measure simpler onboarding.** There were 73 tool calls before the
   first write across 50 fresh starter projects. Test a short reminder
   that the brief and editable paths are already present. Retain reads
   for existing projects where the current files matter.

All 182 tool calls were native, with zero rejected calls. There were 51
writes, 50 actual changes and 52 public test runs. These traces give little
reason to add another call parser. The proposed changes are untested.
Measure them separately against the same tasks, tracking regressions,
edits, model requests and cost. Use fresh unseen tasks before generalizing.

## Per-task scores

Each pair of columns gives the first and second attempt. Seconds measure
the agent session, excluding independent grading.

| Task | Original /6 | Replay /9 | Seconds | Calls |
|---|---:|---:|---:|---:|
| raise | 6 / 6 | 9 / 9 | 14.1 / 8.9 | 5 / 4 |
| pto-left | 6 / 6 | 9 / 9 | 3.5 / 4.6 | 3 / 5 |
| timecard | 6 / 6 | 9 / 9 | 3.1 / 4.4 | 2 / 2 |
| paper | 6 / 6 | 9 / 9 | 9.1 / 5.5 | 6 / 3 |
| mileage | 6 / 6 | 9 / 9 | 6.7 / 7.8 | 4 / 5 |
| receipts | 6 / 6 | 9 / 9 | 2.8 / 2.3 | 3 / 2 |
| quota | 6 / 6 | 9 / 9 | 4.4 / 4.2 | 4 / 4 |
| pto-accrual | 6 / 6 | 9 / 8 | 4.4 / 3.9 | 3 / 3 |
| overtime | 6 / 6 | 9 / 9 | 7.8 / 8.9 | 5 / 5 |
| late-invoices | 6 / 6 | 9 / 9 | 4.2 / 6.0 | 2 / 4 |
| mailing-list | 6 / 6 | 9 / 9 | 4.7 / 4.3 | 3 / 3 |
| badges | 6 / 6 | 9 / 9 | 9.1 / 3.3 | 6 / 3 |
| survey | 6 / 6 | 9 / 9 | 6.0 / 7.6 | 4 / 3 |
| paste-column | 6 / 4 | 9 / 6 | 5.3 / 16.3 | 4 / 8 |
| inventory | 6 / 6 | 9 / 9 | 9.2 / 5.2 | 6 / 4 |
| department-spend | 6 / 6 | 9 / 9 | 3.4 / 3.1 | 3 / 2 |
| missing-timesheets | 6 / 6 | 9 / 9 | 4.1 / 4.5 | 5 / 3 |
| priority-inbox | 6 / 6 | 9 / 9 | 10.4 / 8.3 | 5 / 2 |
| pto-calendar | 4 / 4 | 6 / 6 | 11.9 / 29.0 | 3 / 3 |
| room-conflicts | 6 / 6 | 9 / 9 | 19.7 / 16.2 | 5 / 5 |
| pto-ledger | 6 / 6 | 9 / 9 | 4.1 / 4.6 | 2 / 2 |
| meal-cap | 6 / 6 | 9 / 9 | 7.0 / 6.4 | 3 / 4 |
| invoice-match | 6 / 6 | 9 / 9 | 6.6 / 5.9 | 3 / 4 |
| coverage | 6 / 6 | 9 / 9 | 5.4 / 7.1 | 2 / 3 |
| budget-review | 6 / 6 | 9 / 9 | 11.2 / 9.6 | 3 / 2 |

## Run details

December 18, 2026 · revision abe49e8 plus the local office recording
scripts. OpenRouter routed all 228 requests to Liquid for
`liquid/lfm-3-1.7b`. Reported cost was $0.02805363. All requests returned
HTTP 200. The two passes took about 107 seconds overall with four
concurrent slots. Each session had 150 seconds, eight turns, 16 tools,
temperature 0.2 and the same explicit write_file and run_tests guidance.
There was no automatic skill injection. These are guided hosted trials,
not a local quantization or unprompted chat test.

The [campaign](../office/campaign.js) saves private captures under
`.smallcode/benchmarks/office-liquid-UsZWA7` for this run. The corresponding
replay directory is `spud-applets-web-office-liquid-UsZWA7` under the
same root. Keep both local. For a new paid pair run
`node bench/office/campaign.js`, then use the new directory basename with
`node bench/office/review.js <batch>` to produce local recordings.
