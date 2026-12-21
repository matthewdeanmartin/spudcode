# Author a benchmark

## Use Bench Studio

Open **Home → Bench Studio**. Name a project, choose a language and enter the task. Add at least two public examples. Put quotes around JSON strings. For a website, enter an action list such as `["add","!result=1"]`. Keep all confidential inputs out of the public examples.

For a function, paste a known correct solution in **Submission source** and an intentionally faulty solution in **Plausible wrong variant**. Select **Validate bench**. Add an example if the wrong solution passes. For an independent check, load a separate private JSON file of input and expected output pairs. Private examples stay in this tab and must be reloaded after leaving.

Choose **Publish locally** to freeze a version or **Open in new project** to publish and start work. A duplicate has a new ID. Compare the draft with earlier versions before changing a requirement. Use **Export bench** or **Export ZIP** to move the public contract between computers. Drafts are local to the browser and address. Compatible TOML imports convert simple public equality examples only.

A useful benchmark answers a decision. For example, does giving the model JavaScript probes improve its chance of producing a correct meeting calculator within the same time limit?

**New benchmark** runs the supplied challenges. For your own task, use the manual protocol below with [custom function projects](./author-projects.md). The current picker has no custom grader import. Manual scores stay in your worksheet. Adding a built-in challenge requires [development work](./contributing.md#extend-a-challenge).

## Run a first comparison in the app

Suppose you want to know whether your laptop can build a working shopping cart. Start with a task that already has a grader.

1. Start the full installation with `npm run web`. Open **Benchmarks → New benchmark**. Choose **Office · Interactive websites**, then **Stock cart**. This runs in a browser.
2. Select your local provider and model. Keep the recommended preset and editing mode. Enter `cart-v1` in **Campaign** and set a time limit you could tolerate in real use, up to 300 seconds.
3. Choose **Start benchmark**. Open the recording. Look at what the model saved, which checks failed and why the run stopped. A green public example can still leave a broken cart.
4. Repeat from a fresh start three times per model if you can. Keep the task, campaign and time limit fixed. For a buying decision, let each model use its best known preset. To measure a particular setting, use one model and change only that setting.
5. Open **Benchmark history** and compare the same challenge. Count how often every check passed. Divide the cost of all attempts, including failures, by the number of complete successes. If none passed, say so.

If every model passes, pick a harder task before spending time tuning. Use separate practice tasks to choose settings, then freeze them before running the comparison. See [model tiers](./benchmarks.md#choose-a-model-and-settings).

## Make a benchmark for an existing app

Take a working project and save an untouched copy. Decide what must still work after the change. For example, start with a counter that already adds and resets. Ask the model to add Undo. Specify exactly what Undo should do after Reset and when history is empty.

- **Public example** — Add twice, undo once. The result should be one.
- **Regression check** — Add twice and reset. The result should still be zero.
- **Fresh case** — Decide the expected result for a longer sequence before running the model. Keep that sequence out of model-visible project files and prompts.

For a website, put the public example in **Projects → Execution** as an [interaction check](./browser-projects.md#retry-a-task-with-ralph-loop). Use a fresh copy of the starter for every independent run. Try the same task once with Ralph off and once with it on. Compare equal total time allowances, such as one six-minute attempt versus three two-minute tries. Check the saved app against the other cases yourself. Record the first and final results separately. A repair attempt counts toward the cost of that run.

## Add a website challenge to the built-in picker

If you develop SpudCode, the shortest path is to follow the counter example in `bench/office/web/sites.js`.

1. Give the task a unique ID. List the control IDs and types, then write the request in ordinary language. The helper adds the exact HTML IDs to the prompt.
2. Define six steps. Each step lists actions and the expected visible result. Use `qty=2|add` to fill a field and click a button. The browser stays on the same page between steps. The first step is public.
3. Add a second public example with the same task ID in `bench/office/web/followups.js`. It continues from the first step. Keep the other graded steps out of the instructions.
4. Run `node bench/office/web/run.js list` and read the generated request. Check every number by hand. The grader adds three shared checks for file delivery, controls and layout, giving nine points in total.
5. Test the grader on a correct solution and one with a deliberate defect. Run `npm test`, restart the installed app and verify the new task in the picker. See `test/lot-desk.cjs` for a browser test with good and broken solutions.

The calibrated warehouse and fresh-context repair experiments use a separate command-line runner. See `bench/office/web/README.md` in the source tree for the commands and spending limits.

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
