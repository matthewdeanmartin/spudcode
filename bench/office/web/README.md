# Office browser challenges

## Calibrated comparison and fresh-context repairs

[Results](../../results/cart-tuned.md) and [attempts](../../results/cart-tuned.csv) distinguish calibration, scored tasks and repairs. The original 4K campaign remains a separate control. A campaign name beginning with `tuned-` uses a shared $0.54 allowance. Leave SPUD_CART_LIVE unset for dry runs. Use one process at a time. Select the same tool-capable model IDs for both calibration commands.

```sh
node bench/office/web/cart-campaign.js tuned-demo invoice all MODEL_ID
node bench/office/web/cart-campaign.js tuned-demo conflict all MODEL_ID
node bench/office/web/cart-campaign.js tuned-demo stock all MODEL_ID
node bench/office/web/cart-campaign.js tuned-demo hard all MODEL_ID
node bench/office/web/cart-campaign.js tuned-demo returns all MODEL_ID
node bench/office/web/cart-campaign.js tuned-demo repair agent-scripts MODEL_ID
node bench/office/web/regrade-cart.js tuned-demo
node bench/office/web/cart-report.js tuned-demo --csv
node bench/office/web/replay-history.js tuned-demo
```

The last three commands are offline. Regrading checks timed-out warehouse submissions with saved scripts twice and records a separate local score file only if both replays agree. The report preserves the first scores.

The first scored command freezes a preset per model in the ledger. Calibration tries two tool-based settings on Invoice Editor and Conflict Desk. Rank by completed grades, then total points, then reported dollars and time. Whole-file preferences remain available for general projects. This experiment requires file tools. The richer workflows expose their respective menus even when the baseline selects compact tools.

The version 2 briefs in lot-brief.js retain the original final grader. The repair challenge starts with a Qwen4 35B Lot Desk submission that passed 21/21. It asks for the returns feature. Each fresh session gets only the goal, current website and most recent public reproduction. A separate acceptance journey checks refunds, history and error handling. Stop on acceptance, provider failure or three sessions. Report the latest grade and the trajectory, never the best private grade. Only the repair task enables the new inverse check in this campaign. Replay it on prior files offline to measure extra failure detection.

## Stock Cart and Lot Desk pilot

[Compare the three workflows](../../results/cart-pilot.md). The runner uses the existing browser sandbox, synthetic prompts and a separate final grader. No paid requests are needed for the fixtures.

```sh
node test/lot-desk.cjs
node --test test/spud-cart.test.js test/spud-refactor.test.js
node bench/office/web/cart-campaign.js demo stock all
```

The last command is a dry run. For a paid run set `SPUD_CART_LIVE=yes` in the process environment, configure OpenRouter and choose a fresh campaign name. Use the same name to share the $0.90 ceiling across sequential commands. Run one command at a time. Never launch concurrent processes against the same ledger. A different name starts a new allowance. Use `stock`, `hard` or `returns`, followed by `baseline`, `guided`, `agent-scripts` or `all`. Optionally append hosted model IDs from the runner's list. Successful grades are skipped on resume. Provider failures remain ungraded and eligible for another attempt. Read the local ledger with `node bench/office/web/cart-report.js NAME` or add `--csv` for the attempt table.

All arms start with the same three website files. Stock Cart uses the original nine checks. Lot Desk v1 asks for inventory reservations, exact invoicing and reversible actions. Three browser journeys contribute six observations each, with three shared delivery checks. Lot Returns v1 adds three journeys covering reverse allocation of shipped units and invoice cents. These 21- and 39-point contracts are separate from the nine-point dashboard. The second task's UI IDs, integer domains, examples and rounding rules are in the public prompt in `lot-desk.js`. Only the public example pair is used for model feedback. Keep the other journeys in the local grader.

## Spreadsheet applets

Choose **New benchmark → Challenge → Office · Data Applets**. Download the synthetic sample CSV and read the brief in the picker. The four tasks are expense cleanup, a quarterly spending cross-tab, a multiple regression forecast and a regional sales dashboard. They run with the offline Data Applet starter. No external assets are required.

The `data-v2` public workflow tests whether a model can implement a report in `app.js` while the harness supplies imports, exports and the rest of the page. In whole-file mode the agent gets the offline API guide and only its editable script. After a failed public check, the `interact` tool starts with the public CSV loaded. No private workbook is used for feedback. On OpenRouter, if at least 90% of a truncated response went to reasoning, the existing recovery loop requests low effort on the next turn when hints are enabled and no effort was selected. This does not add a turn or change the saved preset.

The `office-data-v1` grader awards six public points for startup, import, controls and headers, results, interaction and export. Three further checks use a different Excel workbook, edge cases and invalid input. Each dataset loads in a fresh sandbox. The grader captures the actual CSV and Excel downloads and parses them inside the sandbox. The dashboard also needs correct Chart.js series and a PNG matching the trend canvas. Numeric tolerance is 0.001.

Run `npm run test:data` for offline positive and negative controls and two scripted editing sessions. To use a local provider, run `node bench/office/web/run.js data ENDPOINT MODEL`. The task IDs are `expense-cleaner`, `spending-pivot`, `sales-regression` and `sales-dashboard`.

### Hosted comparison across machine sizes

Run `node bench/office/web/data-tiers.js` to check the OpenRouter catalog without starting inference. To launch the paid comparison, append a total dollar limit and a whole number of minutes. For example, appending `0.25 40` allows up to a quarter dollar and 40 minutes for the entire campaign.

The runner uses four workers and each model’s recommended website settings when available. It asks the seven [hosted candidates](data-tiers.js) to build each app once. The workers reserve the cost of a full request before sending it. If a request is interrupted without a bill, the runner keeps its reserve and reports it separately in the local ledger. A conservative reserve can end the run early. The runner prints the campaign name for Analytics and saves recordings under `.smallcode/benchmarks`.

Use synthetic examples only. [Liquid's hosted model](https://openrouter.ai/liquid/lfm-3-1.7b) may retain input and output for training. Mistral 5 Nano uses its zero-data-retention route and omits temperature when unsupported.

## Websites and functions

Choose **New benchmark → Challenge → Office · Interactive websites** or
**Office · JavaScript functions**, then choose a level and task in the
Office task list. The installed app uses a fresh sandbox and the selected
model. Use **Benchmark history** to review the nine checks and open the
submitted artifact. The setup guide covers [browser dependencies](../../../docs/install.md).

In the installed app, **Analytics → Passing websites → Open website**
launches a saved 9/9 submission in the browser sandbox. Choose **All website
attempts** to inspect partial scores. The pass percentage uses all graded
website attempts in the selected dataset and filters, including failures.
Select a model to see its own rate.

For a function, choose **Analytics → Try JavaScript functions → Try JavaScript**.
The first public input and its expected output are shown together.
Choose **Run artifact** to execute it or **Reset example** after editing.
See the [Liquid website results](../../results/office-sites-liquid.md)
for two failures reproduced in Chromium.
The [plain English run](../../results/office-sites-plain.md) compares
the revised requests and recovery loop with the earlier results.

Each level has ten challenges in each suite. Difficulty is a design goal
until model results establish the actual ordering.

| Level | JavaScript functions | Interactive websites |
|---|---|---|
| 1 | Running balances, rolling windows and messy exports | Live fields, toggles and validation |
| 2 | Reconcile and rank grouped records | Form submission, keyboard input and dependent controls |
| 3 | Intervals, calendars and room assignments | Tables, lists, pagination and filters |
| 4 | Stateful queues and resource allocation | Multi-step approvals, editing and synchronized controls |
| 5 | Exact scheduling, optimization and graph dependencies | Undo and redo, reservations, checkout and reconciliation |

## Commands

List tasks or verify the grader locally without contacting a model.

~~~powershell
npm run bench:office -- list
node --test test/spud-office.test.js test/spud-recovery.test.js
npm run test:office
~~~

Run selected tasks by appending their IDs. Omit IDs for one attempt
at every task in that suite. Replace local-model with the served ID.
The OpenRouter example makes paid requests using configured credentials.

~~~powershell
npm run bench:office -- sites http://127.0.0.1:8080/v1 local-model desk-counter shift-planner
npm run bench:office -- functions http://127.0.0.1:8080/v1 local-model cash-low project-orders
npm run bench:office -- sites openrouter liquid/lfm-3-1.7b booking-dates
~~~

Each CLI invocation creates a separate campaign under
`.smallcode/benchmarks/spud-applets-office-*`. The installed app discovers
these recordings. Keep them local because they contain prompts, responses,
tool arguments and files. A provider interruption is recorded separately
from a wrong answer. Session limits exclude independent final grading.

## Scoring

[Functions](functions.js) get 10 turns, 18 tools and 16,000 output tokens.
A synchronous main(data) in app.js gets one public example and eight
hidden cases. A fresh browser worker runs each input. The grader computes
expected values with reference functions that stay outside the sandbox.
One failing input does not mask unrelated cases. A worker timeout stops
further execution for that submission.

[Websites](sites.js) get 18 turns, 32 tools and 16,000 output tokens.
Each uses the installed website compiler and an opaque, script-only
sandbox with network requests blocked. The model gets the contract and
two worked examples on the same page. Public run_tests checks the following
three requirements and both examples. The first example is scored. The
[follow-up](followups.js) is extra practice and earns no points. The
[grader](dom.js) starts over on the saved files after the model finishes.
Five graded interactions remain private.

1. Link style.css and a deferred app.js from index.html. Keep scripts,
   event handlers and styles out of the HTML.
2. Use the specified native controls with visible labels and a result
   element. Where the prompt specifies initial dropdown values, the grader
   checks for those values before the first action.
3. Give the result at least 4px padding in CSS and avoid page overflow
   at 375px and 900px on initial load.

Six more points cover consecutive interactions in the same page. Actions
include typing, pressing Enter, checking boxes, selecting options and
clicking buttons. The grader compares visible text with whitespace folded
and checks specified properties such as disabled controls, table row counts,
selected values, classes and computed styles. Later steps can depend on
earlier ones. A static mockup cannot earn a full score. Layout checks are
limited to the declared contract and do not measure visual quality.

The [browser controls](../../../test/office-fixtures.cjs) implement the
50 sites independently of the expected interaction scripts. The offline
test also verifies that wrong CSS, static output and script errors lose
credit. These checks test the grader and do not measure a model.

## Recovery

### Editing mode

In a JavaScript browser project, open **Execution**, select **Whole files ·
no model tools**, then save the settings. This applies to editing turns.
Investigate remains a read-only tool workflow. For a standalone Office
benchmark, choose the editing mode in **New benchmark** or set
`SPUD_EDITING_MODE=whole-files` for the benchmark process. Set `SPUD_TOKEN_LIMIT` to change the 16,000 output token limit. The default is
`tools`. The OpenRouter picker also lists text models without advertised
tool support in whole-file mode.

SpudCode sends the current project files on every attempt. The model
returns a filename on a line by itself followed by a fenced block with the
complete contents. It may return multiple files. Unmentioned files stay
unchanged. Duplicate names, unknown paths, extra prose, oversized files
and unfinished blocks reject the entire edit. This format is intended for
small projects that fit comfortably in the model's context window.

The harness runs lint and public checks after applying the batch. It sends
the current files and diagnostic feedback on the next turn. It stops on a
public pass, three consecutive invalid or unchanged attempts, or the normal
turn or time limit. A failed public check still leaves the saved project
available to the independent grader.

### Scores and missing replies

In **Analytics → Recordings**, select **Zero scores** to see why attempts
earned no points. Each row lists the observed host names when available.
The benchmark history filter **Empty replies and provider errors** includes
excluded attempts. Three or more exclusively empty, normally stopped
responses with no edits or calls are ungraded. The trace cannot determine
which part of the serving chain caused the missing output. Explicit provider
errors are also ungraded. Malformed submissions, truncated replies and
unsuccessful edits retain the score earned by the saved files.

### Native tool mode

With hints enabled, the harness parses app.js after each write or patch.
Acorn checks syntax without executing the file. The tool confirms the save
and reports the error location, nearby source and an unmatched opening
delimiter when available. The agent must edit the file itself. Each save
checks syntax again. In office-dom-v4, once all three files differ from
their starters, each change runs the public checks. A pass here or on
explicit run_tests ends the attempt immediately, even in a batch of calls.
List and table errors describe what the browser found inside #result.
The independent grader still
scores the saved files if a session runs out of time or turns.

When app.js parses, the local server runs ESLint with browser globals and
five rules (`no-undef`, `no-const-assign`, `no-func-assign`, `no-dupe-keys`
and `no-unreachable`). It ignores inline configuration, loads no project
plugins, changes no files and returns up to three findings. These are
advisory. Only the existing browser checks determine points.

After a syntax error, lint finding or failed public check, the agent gets
`lint_js` and, for websites, `interact`. Each interaction uses a fresh
sandbox. Pass an array of one to eight strings in `actions`, each up to
300 characters. For example, `["qty=2","add","?sku","?result"]` fills a
field, clicks a button and inspects two elements. Use `id=true` to check
a box. Actions target literal IDs and use DOM events. This tool does not
accept JavaScript, expose test cases, change source files or certify that
the project works.

Compare the [lint rerun](../../results/lint-web.md) and the
[automatic checks rerun](../../results/gold-web.md).

When a browser JavaScript response hits the token limit with hints enabled,
the harness requests one short tool call. It preserves earlier saves and
discards the incomplete turn from the next request. It retries at most once
per session run, within the original turn, tool and time limits.

For websites, run_tests reports missing or duplicate IDs, broken labels,
and JavaScript errors. Office benchmarks also check their declared controls
and report the action, expected result and observed DOM state. If an action
cannot run, remaining dependent checks are marked skipped and earn no points.

With hints enabled, two identical public failures on unchanged browser
JavaScript trigger a request to trace the failed input, edit and retest.
One unchanged retry is skipped with the last diagnostic. A saved change
clears that pause. If the agent then tries to finish without rerunning
the check, it gets a verification reminder. Each request has at most two
repair nudges, with the existing deadline, turn, tool and stall limits.
Hidden grades are never fed back to the model.

## Itsy recovery experiment

[Results and limitations](../../results/itsy-web.md) · [Paired attempts](../../results/itsy-web.csv)

The [runner](itsy.js) uses four calibration tasks outside the ten scored
websites. Each model keeps its previously selected sampling settings. The
runner compares whole files, standard tools and compact tools, then freezes
one choice per model across all four conditions. Conditions rotate within
each task to distribute provider load over the experiment.

These commands spend OpenRouter credits. Use a fresh private ledger and
explicitly approved caps. Both phases share the same clock and spending
limit, including the pause between them.

```sh
node bench/office/web/itsy.js calibrate .smallcode/itsy-run.json 0.25 30
node bench/office/web/itsy.js compare .smallcode/itsy-run.json
```

The optional `retry` phase takes the same ledger and retries ungraded
provider interruptions once. It preserves the original recordings. Each
phase prints a campaign suffix. Pass the calibration and comparison
recording directories to `node bench/office/web/itsy-results.js` for a CSV
of scores, costs and interventions. The comparison uses complete groups
of four, counting real zeroes and excluding unavailable grades.

## Combined SmallCode fork comparison

The [fork comparison](../../results/forks-web.md) uses the same three models,
ten sites and calibrated editing modes. Both rounds include all Itsy helpers.
Round B also enables the four forks’ ideas together. Each pair starts with
the same prompt, tools and model settings.

For a new paid run, supply a fresh ledger and explicit dollar and minute
limits with `node bench/office/web/itsy.js forks LEDGER DOLLARS MINUTES`.
The same optional `retry` phase and limits apply. Pass just that campaign’s
recording directory to `node bench/office/web/itsy-results.js`. It matches
A/B pairs and reports the last fork intervention recorded on each turn in
`forkEvents`. A blank field means no such intervention was recorded.

## Public checks comparison

[Results and replay](../../results/public-checks.md) use the same ten office
sites and three calibrated models as the fork experiment. Both rounds use
the full recovery loop. Only B adds a third public interaction from
[invariants.js](invariants.js). Those rules are authored from the user
brief and the two public examples. They are independent of the six graded
interactions. New regular runs enable them on sites with a rule.

The paid command is `node bench/office/web/itsy.js route LEDGER DOLLARS MINUTES`.
The two rounds share the ceiling. Round A uses `route-v1` and B uses
`invariants-v1` in the recording's publicPolicy field. The grading rubric
still has nine points. Keep policies separate when comparing history.

For an offline check run `node bench/office/web/regrade-sites.js DIRECTORY`
on the campaign directory. It uses saved files only, runs both public
policies and the independent grader, and prints CSV without modifying
recordings. It does not contact a model.
