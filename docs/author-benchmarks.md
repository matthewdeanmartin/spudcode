# Author a benchmark

## Use Benchmark Studio

Open **Home → Benchmark Studio**. Name a project, choose a language and enter the task. Add at least two public examples. Put quotes around JSON strings. For a website, enter an action list such as `["add","!result=1"]`. Keep all confidential inputs out of the public examples.

For a function, paste a known correct solution in **Submission source** and an intentionally faulty solution in **Plausible wrong variant**. Select **Validate bench**. Add an example if the wrong solution passes. For an independent check, load a separate private JSON file of input and expected output pairs. Private examples stay in this tab and must be reloaded after leaving.

Choose **Publish locally** to freeze a version or **Open in new project** to publish and start work. A duplicate has a new ID. Compare the draft with earlier versions before changing a requirement. Use **Export bench** or **Export ZIP** to move the public contract between computers. Drafts are local to the browser and address. Compatible TOML imports convert simple public equality examples only.

A useful benchmark answers a decision. For example, does giving the model JavaScript probes improve its chance of producing a correct meeting calculator within the same output token limit?

**Publish and run** opens **New Benchmark Run** with the published version selected. Both built-in tasks and your versions appear under **Challenge**. Only the built-in Office collections need an Office task. Private examples in the editor do not travel with the version. Automated Studio scores cover your public checks. Keep an independent set for final verification.

For a small game, choose **Interactive website**. Ask for a counter that starts at zero, increments on each press and resets on demand. Specify buttons with IDs `play` and `reset` and an output named `score`. Use an interaction list like this.

```json
["!score=0", "play", "play", "!score=2", "reset", "!score=0"]
```

Each assertion earns one point. The runner replays the steps through each assertion in a fresh page. A failure in an earlier required step can also fail later checks. For a function, each input and expected output pair is one point. A perfect score means all required checks passed.

Use **Customize starter** for an existing implementation. Website projects accept extra text files such as `src/game.js`. Keep the template entry files. Function projects use their runtime's fixed files. Use **Check starter interactions** to test the website before publishing. The complete public bench with customized files must fit in 64 KiB. The importer accepts declarative checks only.

## Choose a run strategy

Select **Benchmarks → New Benchmark Run**. Choose the challenge, workflow, model, tool menu and preset. Start a single model directly. For a queue, choose a strategy, press **Add selected model** for each configuration in the intended order and review the list before starting.

- **Model escalation** starts fresh each time. Put the cheapest suitable model first. After one model exhausts its attempts the next takes over. The first perfect submission ends the queue.
- **Escalating repair** starts a fresh conversation with the best graded files and score so far. Hidden grader details stay out of the repair prompt. Report this separately from fresh starts.
- **Model comparison** runs all configurations. Choose one to four concurrent browsers. Local models on the same endpoint take turns. Use one browser when measuring speed without contention.

Choose up to five attempts per configuration. Use **Cancel attempt** for one job or **Stop queue** for the remaining jobs. Restarting the server interrupts the queue. Completed attempts stay in Benchmark Runs with links to compare submissions. **Run again with these settings** copies a fresh run into the form. Check the current provider and preset versions before starting.

Hosted queues require explicit permission and a shared USD allowance. They can send public project files, including earlier local attempts in repair mode. Reservations cover a full context and output allowance at the selected rate ceilings. Missing receipts stop further dispatch. A provider may have no route at those prices. Use synthetic inputs when evaluating hosted models.

In **Benchmark Runs** or **Analytics → Recordings**, choose **Perfect** to find complete successes. Combine this with artifact and recording filters. Use **Partial**, **Zero** and **Ungraded** to examine failures separately.

## Run a first comparison in the app

Suppose you want to know whether your laptop can build a working shopping cart. Start with a task that already has a grader.

1. Start the full installation with `npm run web`. Open **Benchmarks → New Benchmark Run**. Choose **Office · Interactive websites**, then **Stock cart**. This runs in a browser.
2. Select your local provider and model. Keep the recommended preset and editing mode. Enter `cart-v1` in **Campaign** and keep the output token limit at 16,000. Raise it for a harder task, and use the same limit for every model.
3. Choose **Start benchmark**. Open the recording. Look at what the model saved, which checks failed and why the run stopped. A green public example can still leave a broken cart.
4. Repeat from a fresh start three times per model if you can. Keep the task, campaign and token limit fixed. For a buying decision, let each model use its best known preset. To measure a particular setting, use one model and change only that setting.
5. Open **Benchmark Runs** and compare the same challenge. Count how often every check passed. Divide the cost of all attempts, including failures, by the number of complete successes. If none passed, say so.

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
task_version,trial,model,tools,limit_tokens,elapsed_seconds,rows_passed,rows_total,stop_reason,recording
```

If three trials score 7, 5 and 6 out of 7, the model passed 18 of 21 cases but solved the complete task once in three tries. Report both numbers. Look at failures before deciding whether another tool helped.

For automated trials choose [Run a comparison](./benchmarks.md). Compare the same challenge and project type. A function and a complete form impose different requirements. [Read a recording](./sessions.md) to see what the model actually tried.
