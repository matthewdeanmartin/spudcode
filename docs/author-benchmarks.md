# Author a benchmark

A useful benchmark answers a decision. For example, does giving the model Bash improve its chance of producing a correct meeting calculator within the same time limit?

**New benchmark** runs the supplied challenges. For your own task, use the manual protocol below with [custom function projects](./author-projects.md). The current picker has no custom grader import. Manual scores stay in your worksheet. Adding a built-in challenge requires [development work](./contributing.md#extend-a-challenge).

## Freeze the contract

Write down the task, starter files, allowed tools, limits and scoring rule before collecting attempts. Give every candidate the same examples. Specify units, rounding, invalid inputs and return types. Exclude inputs for which you cannot say what a correct result is.

For the meeting calculator, publish the three examples in the [project tutorial](./author-projects.md#build-a-meeting-calculator). Keep the following teaching cases in the evaluator's notes. These illustrate a separate evaluation and do not describe the installed private grader. Use fresh cases for a real study if participants can read this guide.

| Input | Expected cents | Failure detected |
| --- | ---: | --- |
| `[3,20,1250]` | 1250 | Missing head count or wrong time conversion |
| `[1,29,1]` | 0 | Always rounding up |
| `[1,30,1]` | 1 | Truncating a half cent |
| `[2,15,1]` | 1 | Rounding before combining people |
| `[4,50,0]` | 0 | Rejecting a free meeting |
| `[2,-1,500]` | -1 | Missing duration validation |
| `[0,0,0]` | -1 | Checking zero cost before validating people |

For valid inputs multiply people by minutes by hourly cents, then divide by 60 and round once. Check the worksheet with a known correct function and deliberately broken variants. A constant zero passes two rows, so a single passing case proves little.

## Grade your own task manually

1. Create a fresh named project for each trial. Use only the public task and examples. Record the model ID, settings, tool menu, start time and stop rule.
2. Stop at the agreed limit. Preserve the submitted files and original public results. Finish collecting all attempts before revealing evaluation cases.
3. In each completed trial, open **Task & examples** and replace the examples with the pairs from your worksheet. Save, then use **Run checks** without sending another model message. The examples become visible in that project. Never reuse this project for a fresh trial.
4. Record the observed output against each expected value. If a check stops early, test the remaining rows individually. A wrong type, exception or missing answer fails that row. Record infrastructure failures separately and apply the same rerun rule to every condition.
5. Score one point per passing row. Report both the fraction of rows passed and the number of fully correct attempts. Keep repairs after grading in a separate study.

## Compare results

Copy this header into a local CSV file. Use a stable task version whenever the scoring rules change.

```csv
task_version,trial,model,tools,limit_seconds,elapsed_seconds,rows_passed,rows_total,stop_reason,recording
```

If three trials score 7, 5 and 6 out of 7, the model passed 18 of 21 cases but solved the complete task once in three tries. Report both numbers. Look at failures before deciding whether another tool helped.

For automated trials choose [Run a comparison](./benchmarks.md). Compare the same challenge and project type. A function and a complete form impose different requirements. [Read a recording](./sessions.md) to see what the model actually tried.
