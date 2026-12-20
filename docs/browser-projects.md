# Browser projects

Start `make web` and choose **In browser**, or open **Projects → New project** from any installed workspace. Filter **Environment** to **In browser**. A Docker installation also includes these choices. The server saves named projects and brokers inference. Your tab runs the agent and its browser tools.

## Try a project

1. Choose **Interactive website**. Review the starter files, checks and export options, give it a name and select **Create project**.
2. Pick a provider and model. Ask for a calculator with three numeric inputs, labeled fields, and a live total. The agent can build the interface and its event handlers.
3. Use **Run checks** to load the site in an isolated frame and detect startup errors. A successful load only confirms the page rendered. Try the calculation yourself under **Files → Preview website**.
4. Open **Projects** later to continue. The working files, conversation and revisions belong to the named project.

You can start directly with your own task. For a benchmark-first workflow, choose **Continue as project** on a recorded attempt with a submission. The [continuation guide](./projects.md#keep-a-benchmark-solution) explains which context can be restored.

For a function project, [edit the task and examples](./projects.md#task-and-examples) from Workspace. Your next session receives them automatically.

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
| Interactive website | index.html, style.css, app.js | HTML, styling and DOM event handlers run together in the isolated website preview. |
| JavaScript function | index.html, style.css, app.js | Static text and styles above trusted controls. The worker calls a synchronous main(data) with a JSON value. |
| Interactive form | index.html, style.css, app.js | A working price and quantity example with live updates. Edit the fields, styles and handler together. |
| WebAssembly | app.wat | WABT compiles a text module locally. Export main with three signed 32-bit integers and one signed 32-bit result. No imports. |
| Browser Python | app.py | Pyodide runs main(data) with JSON-compatible arguments and results. Use the bundled standard library. |

[Watch the working form](./tour.md#template) or [build a tip calculator with Granite](./tour.md#tip).

The **Meeting calculator → Meeting form** challenge in Benchmarks keeps a dedicated layout with people, minutes and hourly rate inputs. Its agent tools include layout inspection and an optional screenshot mode for models that accept images. Existing meeting projects retain those bindings.

The specialized meeting form preview accepts a limited set of elements and attributes.
Scripts in HTML, external assets, arbitrary DOM access from app.js, Node
packages and network installs are outside these contracts. HTML is
rendered separately from the model client. The JavaScript worker uses
the browser engine. Python loads a separate WebAssembly runtime. A fresh
worker for each check can make repeated Python checks slow.

Enter a task and JSON example pairs in the template details for a JavaScript, WAT or Python function. For example, `[[[1,2,3],6],[[0,-2,2],0]]` describes
two addition examples. These are public examples the model can see.
Private grading is available for the built-in benchmark tasks only.

## What persists

- Named browser projects use the installed library. Completed turns save files and a checkpoint together. Leave the tab open until the turn finishes. A closed or interrupted tab can lose the in-progress turn. The server never runs browser project commands.
- **Temporary browser studio** keeps a separate scratch draft in a tab. Download its project JSON before closing. A download contains source, task and template data. Opening a download starts with fresh conversation context.
- Optional Bash is a browser implementation with an in-memory filesystem.
  Commands start in `/tmp/project`. Working directory and scratch changes
  survive between Bash calls within a task. File tools save project edits.
  Example checks use the saved project. In the editor, try
  `node -e 'console.log(require("./app.js").main([6,30,8000]))'` or
  `python3 -c 'import app; print(app.main([6,30,8000]))'`.
  These commands run JavaScript and Pyodide on copies of scratch files.
  They also accept a script path or standard input. JavaScript supports
  basic file reads and local modules. There is no native Node runtime,
  PowerShell or host process access. The paired benchmarks use the
  original browser shell without these interpreter commands.
- Stop terminates work. A runaway function can still exhaust the tab's
  resources. Asset bytes and elapsed time are observations. They do not
  measure total memory. The editor sets no RAM quota.
- Browser tasks need an open tab. Background jobs remain available for supported server-run projects.

## Direct launch

```sh
npm run web:browser
npm run web:browser -- --endpoint http://127.0.0.1:18800/v1
npm run web:browser -- --provider openrouter
npm run web:docker
```

OpenRouter is opt-in. Set the existing OpenRouter key in the environment
or local configuration. Prompts, source excerpts and tool output can be
sent to the selected provider. Requests can incur charges. The inference
broker keeps credentials and provider requests outside generated code.
Only use trusted project downloads and review any export before running
it on a host. The public Pages demo remains a separate offline experience.

See [Benchmarks](benchmarks.md) for the paired trial workflow.
