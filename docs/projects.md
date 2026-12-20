# Projects and checks

[Author a function with runnable examples](./author-projects.md) or [review how projects and sessions share files](./help-projects.md).

A fresh installed workspace opens **Projects**. Choose **New project**, open a saved project, or select **Start temporary workspace** to begin without naming anything. The **Workspace** tab also takes you directly to the current session. You can also use the terminal chooser. Run `npm run templates` for the template IDs. Each template has a small file layout and a fixed check command. The simpler `--starter --stack python` option seeds files without the full template workflow.

| Project | Verification |
| --- | --- |
| [Modular website](./browser-projects.md#build-a-modular-website) | Browser startup and saved interaction checks |
| Python CLI or Flask service | pytest |
| Browser ES modules or Hono API | node:test |
| Ruby Sinatra service | Minitest |
| PowerShell 7 functions | Pester |
| Bash functions | Bats |
| SQLite query and fixture | Result row comparison |

[Inspect the actual layouts and gates](https://github.com/matthewdeanmartin/spudcode/blob/main/templates/README.md).

In an empty temporary workspace, choose **In browser**, **Docker** (when available) or **Edit only** to pick a starter. You can also send a task directly to use the environment shown beside the heading. Save existing work before changing environments.

## Start a fresh conversation

A **Follow-up task** uses recent messages from the active session. The information button beside the label tells you whether the model has conversation context. Editing a file manually or restoring a revision resets that context.

Choose **New session** to name the next conversation, or send `/clear` by itself to start immediately. The command stays local. Both options keep your files, revision history and project instructions. In a temporary workspace, save to a new project to revisit earlier sessions.

## Where files live

A temporary project lives in memory until the server closes. Choose **Save to project** in Workspace, Projects or Files, or use `/name` in the terminal. The installed app autosaves named projects in `~/.spudcode/projects` with up to 12 revisions. The Pages demo saves only in browser storage. Use fictional examples there.

In a named workspace, the project name opens its summary. **Autosave folder** links to the library directory. If the browser blocks local folder links, use **Copy path** and paste into your file manager.

## Project settings

Select a project name to open its overview. **Open workspace** continues its active conversation. **Browse files** opens a read-only snapshot if another project is active.

- **Instructions** lets you include template guidance and write extra instructions for this project. Preview the system prompt before saving. These instructions apply on subsequent turns.
- **Models** offers a preferred provider and model. In the installed workspace, click **Change model** or send `/model` by itself. Pick a provider, then choose a recommendation or browse the full list. Click **Use model** to switch or press Escape to cancel. If you see **Review model**, the saved session choice or project preference differs from the running model. Choose **Use model** or **Keep current**. The running workspace is shared by tabs. The overview shows the last recorded model separately.
- **Execution** shows the project's environment. Browser projects keep their browser runtime. On a Docker server, you can restrict a project to editing only. A server started in edit-only mode cannot enable Docker commands from this menu.

## Task and examples

Custom JavaScript, Python, WebAssembly and Docker Python functions keep a task and a set of input/output examples with the project. A benchmark is optional. The same examples guide the agent and supply the expected values for **Run checks**.

1. Open **Task & examples** on the workspace toolbar or the project's overview. Edit individual rows or use **Edit as JSON** to paste multiple pairs. For a doubling function, try `[[2,4],[7,14]]`. For a function that takes an array, try `[[[1,2,3],6]]`. Strings need JSON quotes.
2. Choose **Workflow for new sessions**. Choose Guided checks for repair feedback, Investigate for questions, or an [unguided agent](#choose-a-workflow) to let the model choose its own steps. Test first requires a compatible Docker template with a separate test file.
3. Save and return to Workspace. **Workflow** in the toolbar changes just the current session. **Run checks** tests the current files against the new examples. Changing examples leaves the files and previous recordings intact.

Each new session starts with the saved task and examples, even when the conversation is empty. The model receives them with each request and can call `read_project_spec`. If it overlooks a pair, open **X-ray** and inspect the model input, or ask it to read the project spec. Examples are visible to the selected provider, so avoid sensitive inputs.

[Watch a change to the examples and workflow](./tour.md#examples).

## Keep a benchmark solution

Choose **Continue as project** in Benchmarks or Session viewer. The new project opens in Workspace with the submission as working files. For example, follow a meeting calculator attempt with “Now include sales tax.” The original grade and recording stay unchanged. Review the offered model before sending a follow-up.

| Recovery option | What you can do |
| --- | --- |
| Continue session | Resume a matching checkpoint with the files and recent conversation. The transcript keeps earlier events. |
| Continue from files | Edit a legacy submission. SpudCode reconstructs available dialogue from the task, recorded answers and specification. |
| Recording only | No compatible files were retained. Keep the recording as evidence in an existing project. |

Choose an existing destination and **Attach candidate** to keep a submission alongside your working files. Compare candidates on the project overview. If an older save created a conversation-only project, open its saved candidate and select **Continue as project**. You can recover any retained submission this way.

Project format v2 keeps the environment, template version, sessions and original evidence. A file digest ties recent model context to the version of the files it describes. SpudCode reads earlier projects in memory and writes the current format on save. A session export can contain private prompts, files, answers, notes and tool output. Review it before sharing. A project and its candidates share a 32 MiB storage limit.

**Files** supports browsing, search and manual edits. A [Modular website](./browser-projects.md#build-a-modular-website) can hold 128 files in nested directories, 128 KiB each and 1 MiB serialized. Other browser applets use fixed layouts. CLI and Docker projects can hold 32 text files in the root and approved template directories, 64 KiB each and 512 KiB serialized. Use `--include NAME` once per current-directory input. Include only files the model may read.

### Rename a JavaScript symbol

Open a JavaScript file in **Files → Edit file**. Enter a local variable, function or parameter name under **Symbol**. Choose **Find references** to see declaration and use locations as line and column numbers. If several scopes declare the same name, enter the declaration line. Enter a fresh name and choose **Rename in draft**. Review the source, save the edit and run checks. **Cancel edit** discards the draft.

The rename applies to one file. Strings, comments, unrelated bindings and property names stay intact. Check other files and HTML for references before saving. For a direct named export, split the declaration and export before renaming. Modular website agents can use `find_references` and `rename_symbol` with the standard tool menu. Investigate can look up references without editing.

## Try and keep an artifact

In the installed workspace, **Files and preview** opens the current project. From a conversation or a benchmark, **Open artifact** opens the saved result. Check the model, date and agent environment above the files. A separate label tells you where the preview runs. Opening a file or a recording never starts its code.

| Project | Try it |
| --- | --- |
| Website | Choose **Preview website** to open `index.html` with local styles, scripts and relative ES module imports. Use Desktop, Tablet or Phone to check layout. Restart resets the preview. |
| Interactive form | Change the quantity and check the live total. Edit the HTML and script to use your own fields. |
| Meeting form (benchmark) | Fill in the generated form. The browser worker calls the submitted JavaScript and displays cents. |
| Browser JavaScript, Python or WAT | Edit the sample JSON input and run the entry function in a browser worker. |
| Python CLI | Supply arguments as a JSON array of strings and paste standard input. A Docker workspace also lets you choose browser Python with Pyodide. Packages and platform behavior can differ. |
| Flask, Hono or Sinatra | Send a GET to a local route using a fresh Docker test client. Inspect the status, body and HTML preview. No listening port or persistent service is created. |
| Bash, PowerShell, SQLite or Docker Python | Use the displayed input fields in a Docker workspace. Runs use disposable workers. |
| Unknown layout | Read or download source. |

**Download source ZIP** uses browser downloads and includes only files. Under **Export options**, select a destination folder in supported browsers or download standalone HTML for supported sites and JavaScript applets. Standalone sites expect local text resources. Remote libraries, backend requests and arbitrary asset trees may require additional setup. Review generated code before running it outside the preview. The CLI still supports `/save DIRECTORY`.

**Fork as project** creates a fresh named project with an independent file tree. **Open copy in browser studio** creates a tab-local draft for a browser applet. Download the draft before closing the tab.

## Choose a workflow

Use **Workflow** when creating a project or in Workspace. The information button explains the choices available in that environment. Your model and workflow are separate choices. Switching workflow preserves the current files.

| Workflow | What the model can do |
| --- | --- |
| Guided checks | Edit files and run tests with automatic checks and suggestions for repairs. |
| Investigate | Read the project and answer questions without saving edits. |
| Test first (TDD) | Demonstrate a failing test before changing the implementation in a supported Docker template. |
| Unguided Agent, bounded tools | Inspect and edit files, use structured tools and run the project's available checks. There is no general command interpreter. Project code and tests can still execute. |
| Unguided Agent, tools and scripts | Also run arbitrary helper scripts inside the project sandbox. For example, write a small calculation to compare two outputs. |

Both unguided options require a model that returns tool calls. They use the project instructions and constraints. The model chooses what to read, when to test and when to answer. SpudCode checks edited files after the answer when checks are available. A failed check stays visible without sending the model back for repairs. Time, tool and sandbox limits still apply. Open **X-ray** to review the actual calls.

In the full browser install, the scripts option supports virtual Bash with Python and JavaScript snippets. Scratch files last for one task. Docker commands start from a fresh copy each time. Use the file tools to save changes. Modular websites also support the browser-only `transform` tool for saving several scripted edits together. Edit-only projects have no script execution. In the CLI, use `/strategy agent` or `/strategy agent-scripts`.

## What the guided harness does

The model receives the stack conventions, task and tool descriptions. It can search, read, patch, replace, take notes, consult debugging or testing guides and request checks. A failed patch unlocks checked unified hunks. Repeated outcomes trigger guidance and eventually a stop.

The starter smoke test establishes that the environment works. An unchanged scaffold or edits confined to tests and documentation cannot pass the delivery gate. If the implementation changes and the only tests are the starter checks, Workspace labels the result **Starter checks only**. A changed implementation and passing tests still need human review against the requested behavior.

The workflow is a state machine with loops. A template can trigger checks on the first complete edit and again before delivery. Failures return the model to layout, syntax or test repair. The session can recover a previously verified snapshot. Review the assertions and the final code.

In sandbox mode **Run checks** and `/check` use Docker without inference. Each execution gets a disposable copy with no network or host project mount. Shell edits disappear. File tools update the project. A missing image blocks execution. Rebuild images with `npm run images` after a template runtime upgrade.

## Conversations

Choose **Session Project** for a standalone conversation without files, tools or automated checks. Use `npm run cli -- --template session --name Notes` for the same experience in a terminal.

Each named project has a session selector. Start fresh with **New session**. Reopen archived conversations or read transcripts in **Manage sessions and transcripts**. Files and revisions belong to the project. Each conversation keeps separate messages and tool notes. The installed app sends at most six recent conversation messages, each limited to 2,048 characters, plus the current request and current turn. A change to the files invalidates old model context. The transcript stays readable.

Transcripts can include private prompts, answers and tool results. Named projects including revisions and transcripts have a 32 MiB storage limit in the installed app. An autosave conflict leaves changes in memory. Export files before closing if saving fails.

## Keep or share a session

- **Save to project** keeps a temporary conversation even if it has no files. Choose a new name to save its files and revisions together. Choose an existing project and a session title to add the conversation. Compatible files are added without overwriting different contents. If the destination has extra files, the model starts with fresh context.
- **Copy local link** points to a session on this running server. It requires an authorized browser. In the Pages demo, the link depends on this browser profile's saved data. Opening an inactive session shows a read-only snapshot until you choose **Continue in workspace**. A temporary link expires when you save the project or stop the server.
- **Export session** downloads a readable Markdown transcript or full X-ray JSON. Use Markdown to discuss a run and JSON to diagnose it. Check both for sensitive text before sharing. Export files separately from **Files**.
- To attach an export to an installed project, open **Manage sessions and transcripts → Import session JSON**. It creates a separate session without executing code, changing files or adding imported messages to the model context. Imports and the combined project are subject to the 32 MiB limit.

If a temporary conversation is still open on an older server after updating, refresh that tab before stopping the server. Download the X-ray JSON before naming the project. Older servers kept only the last 200 temporary events. Save the files, start the updated server, reopen the project and import the downloaded session.

## Read the timing

The session bar tracks elapsed model time separately from tools. The active request shows a live wait timer. Effective tokens per second divides output tokens by model request time, including prompt processing and transport. Only calls reporting both usage and elapsed time contribute to this rate. The last decode rate appears when the provider reports it. A non-streaming request reports tokens when it finishes.

**Compact** groups successful activity and keeps errors visible. **Show all** reveals tools, tests and timing for the whole conversation. **X-ray** opens a snapshot of the raw events with one detail switch for all results. Filter by event type or search for an error.

## Start a turn from a file

Open **Files**, choose a file and select **Ask about**, **Change**, **Write tests for** or **Review**. Edit the suggested request in Workspace and send it. The installed model receives a path and can use its tools to inspect the project. The file is a focus hint, so other project files are still available. Review changes and run checks afterward.

In the public demo Eliza uses read and patch tools for practice comments. The demo cannot download models, contact providers or execute project code. Browser sessions use local storage, with one level of edit undo. Use one tab at a time.

## Test first (experimental)

In a sandboxed Python or JavaScript template, select **Workflow → Test first (TDD)**. Or use `/strategy tdd` in the CLI. The default is **Guided checks**. The current session remembers its workflow when you reopen it. Each request starts a fresh cycle.

1. The agent can inspect files and must change the template test first. The harness runs it immediately.
2. An import failure opens a setup step for a stub. Setup alone cannot satisfy red. An assertion failure in the designated file unlocks implementation.
3. The agent edits, investigates, and calls `run_tests`. A changed test restarts red. If the corrected test already passes, the harness also tries it against the earlier implementation in a disposable copy. A failing assertion there can confirm red. A passing suite allows refactoring, another test cycle or a final answer. Delivery rechecks the files. Prior passing snapshots remain available if an attempt fails.
4. Open **X-ray** for phase changes, Docker commands and output. A passing test does not prove the assertion reflects the intended behavior. Use Guided checks for exploration, questions or tasks that should already pass.

Other stacks offer the workflows supported by their environment. The public demo plays recordings and cannot run these tests.

In Test first, premature edits are held for the current request (up to eight paths). The model can use `apply_draft` after a failing assertion or write a new implementation. Repeated diagnostics across edits trigger a reminder to check the premise of the test. Starter-only checks are retained in revision history and cannot automatically replace a later attempt.
