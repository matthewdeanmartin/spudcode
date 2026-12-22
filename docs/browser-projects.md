# Browser projects

Start `make web` and choose **In browser**, or open **Projects → New project** from any installed workspace. Filter **Environment** to **In browser**. The server saves named projects and brokers inference. Your tab runs the agent and its browser tools.

## Pick a runtime

- **TypeScript** checks strict types in a worker. In a modular website, create `src/math.ts` and import it as `./src/math.js`. Standalone exports contain the emitted JavaScript.
- **Python** uses Pyodide. Download the browser app ZIP and serve the extracted folder on a separate static HTTP origin. It includes the interpreter. Load a JSON file or paste input, then choose Run.
- **SQLite** creates a new in-memory database per example. Give each input a `schema` and `seed` SQL string. Expected results are arrays of rows. Add `"unordered": true` to ignore row order while preserving duplicates.
- **Lua** runs pure functions with a JSON bridge. Use string keys for objects and dense numeric arrays starting at one. OS access, imports and external bindings are unavailable.
- **Markdown** checks required headings, links, literal text and local heading anchors. Links are never fetched. **JSON Schema** checks a draft 7 schema against sample values with expected true or false results.

## Try a project

1. Choose **Interactive website**. Review the starter files, checks and export options, give it a name and select **Create project**.
2. Pick a provider and model. Ask for a calculator with three numeric inputs, labeled fields, and a live total. The agent can build the interface and its event handlers.
3. Use **Run checks** to load the site in an isolated frame and detect startup errors. A successful load only confirms the page rendered. Try the calculation yourself under **Files → Preview website**.
4. Open **Projects** later to continue. The working files, conversation and revisions belong to the named project.

You can start directly with your own task. For a benchmark-first workflow, choose **Continue as project** on a recorded attempt with a submission. The [continuation guide](./projects.md#keep-a-benchmark-solution) explains which context can be restored.

For a function project, [edit the task and examples](./projects.md#task-and-examples) from Workspace. Your next session receives them automatically.

## Build a modular website

Choose **New project → In browser → Modular website**. Keep the installed server and workspace tab open. Start with the working counter and ask the model to change the increment to two. A tool-capable model can split the app into modules without installing packages. Use a local endpoint for private source. In an isolated office, the installed service connects to a numeric loopback address. A shared internal model needs an approved local gateway that exposes the compatible endpoint.

1. Open **Projects**, select your project, choose **Execution**, and set the interaction check to `["add","!result=2"]`. Save settings.
2. Choose **Open workspace → Run checks**. The original counter fails this check because one click produces 1.
3. Ask the model to implement the change. Run checks again and open **Files → Preview website**. Click twice and verify the output reaches 4.
4. Download standalone HTML to run the bundled app offline. Download source ZIP to keep separate files.

The browser loads a fresh page for each check. Supply up to 24 actions in one JSON array. Each action names an HTML ID. Use `quantity=4` to fill a control, `add` to click, `?result` to inspect, `?*` to list IDs and `!result=8` to compare a value or trimmed text exactly. Include at least one comparison. Use fictional values because the model can see the check. A passing example covers only the behavior it exercises.

The starter keeps `index.html`, `style.css` and `app.js`. Use relative ES module imports and link local stylesheets from the HTML. Extra JS, MJS, CSS, JSON, MD, CSV and TXT files can live up to seven directories deep. The limits are 128 files, 128 KiB each, and 1 MiB for the serialized tree. The saved project including revisions and conversations still has a 32 MiB limit.

In a scripts session the model can run JavaScript probes in a disposable browser worker. Inspect the offered tools before relying on a particular operation.

## Retry a task with Ralph loop

In **Workspace**, pick a workflow, enter one concrete change, and turn on **Ralph loop** beside the task. Set **Minutes per try** and **Total tries**, then choose **Send task**. Three tries at five minutes each allow up to 15 minutes of attempts, including the first. The loop is off by default and applies to this task. Use **Stop** to end it early.

Try this on a counter app. In **Projects → your project → Execution**, save the interaction check below if your buttons have IDs `add` and `undo` and your result starts at zero.

```json
["add","add","!result=2","undo","!result=1"]
```

Ask the model to add undo while preserving the existing Add button. If the check fails, SpudCode keeps the files, clears conversation context and scratch notes, and sends the original task with the most recent failure. A try that runs out of time can also retry. The transcript remains available for review. A passing check after edits ends the loop. The last files remain if all tries fail.

**Choose a meaningful check first.** A site without a saved interaction check tests startup and rendering. It can pass with a broken button. Function projects run their examples. Review the final app yourself.

Guided and both unguided agent modes can retry when the project offers editing and runnable checks. Test first can retry on supported templates. Investigation, chat and edit-only work have no repair loop. A provider error ends the task. Each try gets its own turn allowance and the chosen time limit replaces the usual per-task minutes. The browser project's OpenRouter spending threshold covers all tries together. Keep the tab open while browser code runs.

## Limit browser tasks

Open **Projects → your project → Execution**. Set model turns and minutes per task. The default is 24 turns and 12 minutes 46 seconds. You can also set an output token limit for each task. While a task runs, Workspace shows the time used, the lines changed and the replies so far for each try. **Compact tools** limits tool-based runs to listing, reading, writing, patching and testing where available. It hides script tools even in scripts mode. Investigate remains read-only. The smaller fixed-file projects also support their existing editing presets.

Modular websites use a 48 KiB text target by default. When the message history grows beyond the target, SpudCode drops older exchanges together and keeps the goal, the latest exchange and a short model working note if present. The target excludes tool definitions and can be exceeded by the goal or latest exchange. It is measured in serialized bytes, independent of a provider’s token count.

For an occasional OpenRouter job, choose a model and set a USD threshold per task. SpudCode totals reported costs after each response and blocks the next request when the threshold is reached or cost is missing. The last response can exceed the amount. Starting another task resets the threshold. Leave it blank to disable this check. The timing strip shows reported costs across the conversation. Local models ignore the USD threshold.

## Build a spreadsheet app

In **Projects → New project → In browser**, choose **Data Applet**. The starter works before you send a prompt. Open **Files → Preview website**, choose a CSV or XLSX file and try both download buttons. The starter copies the input rows. Try a request like this one.

> I have a spreadsheet with Department and Amount columns. Sum Amount for each department, sort the departments alphabetically and list how many rows had a missing amount. Keep both downloads.

Use fictional examples when talking to a hosted model. Selecting a file in the preview does not attach it to the conversation or save its contents in the project. The model receives your messages, source files and check results. Review generated code before using it with sensitive information. An exported app runs outside the SpudCode sandbox.

The reader accepts comma-separated CSV or the first sheet of an XLSX workbook. Use unique column headings and at least one data row. Cells arrive as display strings. The limits are 4 MB per file, 10,000 rows, 100 columns and 200,000 cells. Large compressed workbooks may also exceed the expansion limit. The preview shows the first 100 rows. Downloads include the full result. CSV exports prefix formula-like text with an apostrophe. Excel exports write strings as text. Macros, formulas and workbook formatting are not preserved.

For a portable copy, export **Standalone HTML**. A source ZIP or folder also includes `vendor/spud-data.js`. Keep that folder beside `index.html`. Once installed, the app uses no external CDN. The locally bundled libraries include Papa Parse, SheetJS, Chart.js, sql.js, simple-statistics and ml-regression-multivariate-linear.

The project includes HTML, CSS and JavaScript. SpudCode supplies the page and styles. The agent edits only `app.js` so it cannot accidentally remove the file picker or download buttons by replacing the page. In `app.js`, call `const refresh = window.SpudData.start(calculate, onLoad)`. The optional `onLoad(rows)` runs once per new file. Set up dropdown options and reset defaults there. Then `calculate(rows)` returns the rows for the results table and both downloads. Call `refresh()` when a filter changes to run only the calculation. Each callback gets a fresh copy of the imported rows. SpudCode leaves your controls and charts in place. Update them when loading a new file. Models that use tools can read `vendor/spud-data.js` for a short API guide. Models that reply with complete files receive that guide directly. Use `#issues` for warnings, `#summary` for totals and `#charts` for charts. The uploaded rows and filter choices live in the open page. Reloading it or starting a new test creates an empty page. The spreadsheet benchmark loads its public example for each `interact` call, so include related actions in the same call. A page load check alone cannot validate your formulas. Try a synthetic spreadsheet and open its exported results.

## Choose a project type

| Type | Editable files | What runs |
| --- | --- | --- |
| Data Applet | index.html, style.css, app.js | Local spreadsheet upload, previews, reports, charts and CSV or Excel downloads. |
| Modular website | index.html, style.css, app.js and nested sources | ES modules, page startup and optional interaction checks. |
| Interactive website | index.html, style.css, app.js | HTML, styling and DOM event handlers run together in the isolated website preview. |
| JavaScript function | index.html, style.css, app.js | Static text and styles above trusted controls. The worker calls a synchronous main(data) with a JSON value. |
| Interactive form | index.html, style.css, app.js | A working price and quantity example with live updates. Edit the fields, styles and handler together. |
| Browser Python | app.py | Pyodide runs main(data) with JSON-compatible arguments and results. Use the bundled standard library. |

[Watch the working form](./tour.md#template) or [build a tip calculator with Granite](./tour.md#tip).

The **Meeting calculator → Meeting form** challenge in Benchmarks keeps a dedicated layout with people, minutes and hourly rate inputs. Its agent tools include layout inspection and an optional screenshot mode for models that accept images. Existing meeting projects retain those bindings.

The specialized meeting form preview accepts a limited set of elements and attributes.
Scripts in HTML, external assets, arbitrary DOM access from app.js, Node
packages and network installs are outside these contracts. HTML is
rendered separately from the model client. The JavaScript worker uses
the browser engine. Python loads a separate WebAssembly runtime. A fresh
worker for each check can make repeated Python checks slow.

Enter a task and JSON example pairs in the template details for a JavaScript, TypeScript or Python function. For example, `[[[1,2,3],6],[[0,-2,2],0]]` describes
two addition examples. These are public examples the model can see.
Private grading is available for the built-in benchmark tasks only.

## What persists

- Named browser projects use the installed library. Completed turns save files and a checkpoint together. Leave the tab open until the turn finishes. A closed or interrupted tab can lose the in-progress turn. The server never runs browser project commands.
- **Temporary browser studio** keeps a separate scratch draft in a tab. Download its project JSON before closing. A download contains source, task and template data. Opening a download starts with fresh conversation context.
- Project execution settings can enable named scratch state. Use scratch to open a handle, run_js to inspect or update JSON state and save_scratch for an explicit write in a modular project. Edits and retries invalidate handles. Final checks start fresh.
- Stop terminates work. A runaway function can still exhaust the tab's
  resources. Asset bytes and elapsed time are observations. They do not
  measure total memory. The editor sets no RAM quota.
- Browser tasks need an open tab.

## Direct launch

Run `npm run web` and choose Home. On a staged computer use `npm run verify:packs` to compare runtime files with the checked-in manifest. The full installation includes Pyodide and browser automation dependencies.

## Work with local documents

**Home → Work with Excel or CSV** opens the fast worksheet tool. Choose the sheet, search a column, group rows by department, and pick a numeric column for the sum. Sort the result and download a new workbook. This reads displayed values. Check currency formats and the source sheet before using a total.

**Home → Office tools** opens ten local tasks. Choose **Try an example** to see the expected input shape. Then pick your own files and choose **Preview changes**. Compare input filenames, output counts and exceptions before choosing **Download**. Use trusted files, at most 20 and 8 MiB in total. The ordinary worksheet tool has its own smaller 4 MiB limit.

- For reconciliation, supply two CSV or XLSX tables with id and amount columns. Include “payments” in just the payments filename. Inspect duplicate and missing rows before using the matched sheet.
- For consolidation, use department and amount columns. Column order can differ. Give the same worksheet name for all months or leave the field blank to use each first sheet. Check the Sources sheet against Summary.
- The mailing-list tool separates duplicates and invalid addresses. The handbook editor reports local link and heading problems in a flat collection of Markdown files.
- Letters support simple Word templates with lowercase placeholders in one text run. Minutes combine Markdown and an action table. Revision reports compare paragraph text and positions. Complex fields, tracked changes, external references and embedded documents may be rejected.
- PDF packets have a one-page index. The form tool handles text fields and checkboxes. The invoice register looks for labeled text in supported formats. Review extracted totals manually. Scanned pages require separate OCR.

These tasks create new files. They do not recalculate Excel formulas or preserve arbitrary Office layout and signatures. For a portable copy, export the tool as standalone HTML. The export excludes the selected files and results.

## Choose a method and review policy

Choose a workflow when creating the project. For an existing project, choose **Projects → Execution → Guided workflow method**. Investigation saves no edits. The bounded agent chooses structured tools. The scripts agent can also run disposable JavaScript helpers. Choose **Browser Bash (simulated)** for shell utilities inside a browser worker. Its working directory and scratch files last for the task. Use file tools to persist changes. The snippets option adds limited `node -e` and `python3 -c` support. Native commands, PowerShell and access to the host filesystem are unavailable.

Guided methods start from the approved examples. Acceptance testing skips implementation if the starter already passes its examples. Behavior-driven development turns actions into journeys. Design by contract distinguishes ordinary and possible error examples. Characterization tracks previously passing checks. Cleanroom spends one extra model request on independent sample cases. Sample cases are suggestions and stay outside the grade.

Model consultations start off. Ask shows each proposed request before sending. Allowed permits up to three consultations inside a task. The advisor and reviewers use the active model with no tools or inherited history. Panel requests run in sequence. Check suggested fixes yourself. Matching a line of source only verifies a citation. Local-only consultation requires a local model. Keep compact tools off to use consultation.

## Continue after a limit

When a browser project reaches its time, request, tool or spend limit, the workspace saves the files and attempts a fresh public check. Choose **Keep current work** to stop or grant one extra attempt with its own minutes and requests. You can cap additional output tokens and set an OpenRouter spend threshold. The last request may cross that threshold. Changed files, a changed model or unknown billing can block a continuation. No extension runs automatically.

## Publish a static app or use Git

Use **Export options** and review the warnings. Static checks can miss problems. Serve the extracted static site ZIP under its own origin. Use **Download source ZIP** for backup.

With an installed Git client, open the project’s **Git** tab. Select the complete snapshot and review the diff. Omitting an earlier file removes it from the next snapshot. Commit locally first. The project has an independent branch and history. To push that history, enter a credential-free HTTPS repository URL, verify the destination and approve the push. This does not merge with an existing branch. Windows uses Git Credential Manager. If authentication is unavailable, keep the local commit or use a source ZIP.
