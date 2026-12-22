# Epic · Choose a sandbox for each project

**Proposed design · 17 December 2026 · No implementation yet**

Docker, a browser and Windows AppContainer serve different users. Keep Docker
fully supported, including new work on tools, templates, tests and benchmarks.
On a managed laptop that runs Ollama alongside Office, a browser can be the
only practical option. Other users want native Windows tools without a VM.
A Mac user can choose the browser or Docker while native support is researched.

**The design goal is to let a clumsy model use familiar commands and contain
its mistakes.** A real bot ran `rm -rf *` in `/tmp` inside Docker. The success
condition is that it could only damage its disposable copy. Reproduce that
property in the browser. A command filter can't reliably tell whether a
directory is the one the model intended to clean.

Two questions belong to different parts of SpudCode.

- During a turn, where do edits and commands land? This epic covers that
  boundary, recovery and visibility into what ran.
- At handoff, what might the generated app do when someone runs it with
  their own permissions? See the [artifact security DAG](SECURITY_DAG.md).
  A browser check passing does not answer that question.

## What the models actually get wrong

The [shell study](SHELL_EVIDENCE.md) counted 36 failed directory changes,
including 15 from Granite. Half of the 36 referred to generated temporary
directories. There were 25 missing Python aliases and 14 zero exits with
strong error signals. Qwen3.5 9B returned zero on 57 of 70 Bash calls.
These observations support keeping familiar tools available. They do not
establish what either model would do in a browser.

Here are proposed exercises for Qwen, Granite and scripted fixtures. Only
the cleanup incident above and the cited archive observations are reported
behavior. The examples below are predictions to test.

| Ordinary mistake | Consequence without containment | Expected experience |
| --- | --- | --- |
| A failed `cd` leaves the shell in the wrong directory before cleanup | The wildcard removes unrelated work | Let the command affect its virtual copy. Show the failed directory change and removed files. Undo restores the pre-command copy. |
| The bot writes a script with a heredoc and expects it in the next call | The script disappears and the bot keeps looking under an old temp path | Keep the script and working directory for the turn. Flag temp paths when a new turn starts. |
| It redirects a formatter's output onto its input | The shell truncates the source before reading it | Show the change to zero bytes. The pre-command version survives. Offer command and turn undo. |
| It calls `python`, types `run_tests` into Bash or sends Bash syntax to a Python tool | It wastes turns guessing which commands exist | Provide installed aliases, reuse exact redirects and report the available runner on a mismatch. |
| It tries installing pytest, starts a server or loops over bad input | Waiting, retries, a frozen UI or resource pressure | Report unavailable packages promptly, keep Stop accessible and show what is running and for how long. |
| It pipes a failing test through a successful command or collects zero cases | It announces success with broken code | Keep diagnostic shell output and the independent full check separate. |
| It pastes a sample API request or logs the whole CSV while debugging | Unexpected traffic or private rows in the next model request | Keep execution offline, use synthetic fixtures, and separate user preview data from agent context. |
| It accidentally generates a huge table or recurses forever | Browser or OS may reclaim the tab | Show runtime activity and memory when available. Allow Stop and a recovery download before expensive runs. |

## The browser user's first five minutes

1. Run `make web` with the usual Node setup and a tool-capable Ollama model.
   Choose **In browser → Calculator or form** without a Docker installation,
   image probe, native helper or cloud request.
2. Ask for a meeting cost calculator. The agent lists files in Bash, tries a
   formula in JavaScript, writes source and cases, sees a failed example and
   fixes it. X-ray shows the actual runner, scratch changes and full check.
3. Enter six people for 30 minutes at $80/hour. Expect $240. Disconnect
   inference and keep using the app in the open tab.
4. Stop or undo a later change. Download the project, restart the local
   server, import the copy and run the checks again.

Use the same flow with llama.cpp or explicit OpenRouter selection. Show
when messages, files and diagnostics included in context can leave the
machine. A local execution target does not determine model privacy.

## What we can reuse

| Current seam | Consequence for this epic |
| --- | --- |
| [Makefile](../../Makefile), [launch](../bin/spud.js) | Web defaults to sandbox and awaits the toolbox before listening. Branch before library, project and worker setup. A picker inside an already prepared session is too late. |
| [Profiles](../../src/spud/profiles.js), [managed worker](../containers/managed.js) | Preparation resolves a pinned image and runs a version probe. Keep that behavior inside the Docker adapter. A browser runtime needs its own identity and probe. |
| [Pages bundle](../../scripts/browser-session.cjs), [practice client](../../ui/demo.js) | A real Session, threads, edits and events already run in a tab with a practice model and limited tools. Reuse the portable module allowlist. Keep the public [Pages demo](../ROADMAP.md) offline, with project contents treated as data. |
| [Project](../../src/spud/project.js), [revisions](../../src/spud/revisions.js) | Separate pure validation and snapshots from Node file imports. The Pages crypto shim returns source as an equality key. Never expose it as a version, put it in logs or accept it as integrity evidence. |
| [Tools](../../src/spud/tools.js), [test-first workflow](../../src/spud/tdd.js), [session](../../src/spud/session.js) | Worker presence currently enables command paths. TDD can send command strings directly. Inspect events can label commands as Bash. Audit every caller before enabling another executor. |
| [Catalog](../../src/spud/catalog.js), [starter projects](../../templates/README.md) | The existing `browser` project uses grep, Node syntax checks and node:test in Docker. Preserve its ID, files and evidence. Add distinct in-browser contracts. |
| [Web API](../../src/spud/web.js), [launch authentication](../../src/spud/browser.js), [model](../../src/spud/model.js) | Reuse loopback authentication and provider clients. The installed web server owns sessions, jobs, project storage and exports today. Give the browser path a much smaller route table. |

## Choose where work happens

Keep `draft`, `workspace` and `sandbox` as levels of functionality. Add an
execution target for sandbox projects. Provider, project contract and
target are separate choices. A target determines who owns the session.
Replacing only `worker.execute` cannot move the agent into the tab.

| Choice | Session and project | Commands and checks |
| --- | --- | --- |
| Docker | Existing Node session | Linux worker, existing tools, images, templates and benchmarks |
| In browser | Trusted tab | Browser worker, virtual files and supported language runtimes |
| Windows AppContainer | Node session | Restricted native process via a trusted helper after a successful probe |
| macOS App Sandbox | Proposed packaged app | Separately sandboxed helper, research only |
| Workspace / Draft | Existing host session | No commands, no project in Draft |

For an unqualified first `make web`, show a lightweight chooser **before**
creating a toolbox. Offer Docker, In browser and available native targets.
Remember the user's explicit preference where feasible. Preserve explicit
launches, CLI defaults, existing Docker projects, `make workspace`, jobs
and benchmarks. A saved Docker project still opens with Docker. If a
chosen target fails, explain why and let the user choose. Never silently
change targets or run the command on the host.

Host and browser projects use separate route tables. Start a host app only
on explicit selection. Browser mode has no host library, file include,
background job or process launch endpoints. Transfer between compatible
targets by reviewed copy and invalidate old check evidence.

## Browser architecture

```mermaid
flowchart LR
  U[User] --> T[Trusted tab]
  T --> S[Session and tool dispatcher]
  S <--> P[Project draft and undo history]
  S <-->|Model messages only| B[Loopback model broker]
  B <--> L[Ollama or llama.cpp]
  B <-->|Opt in| C[OpenRouter]
  S <-->|Command and file changes| W[Browser worker with virtual files]
  W --> J[JS and Bash-compatible shell]
  W -->|Load on demand| Y[Python via Wasm]
  T --> R[App preview]
  T -->|User action| D[Download]
```

The tab owns Session, prompts, tool decoding, budgets, verification, X-ray
and undo. The server serves trusted assets and brokers inference. Preserve
loopback Host and Origin checks, the one-use link and scoped authentication.
Use configured model endpoints, fixed paths, user-selected models and
server-side keys. No arbitrary URL proxy, provider redirects or server-side
tool dispatch. Never expose a project folder handle to the worker.

### Web Workers and Wasm do different jobs

Use the browser's own JS engine. A [dedicated worker](https://developer.mozilla.org/en-US/docs/Web/API/Worker/terminate)
keeps the UI responsive and gives Stop something it can terminate. No
second JS interpreter or Wasm dependency is required by this design for JS.
Wasm is how we can bring in a language runtime like Python when the user
needs it. Measure each actual bundle, including transitive dependencies.

A worker still has [network APIs](https://developer.mozilla.org/en-US/docs/Web/API/WorkerGlobalScope/fetch)
and origin storage. Give the runner a separate local origin with no project
library, broker routes or credentials. A static runner page on that origin
can own the worker and relay typed messages through a dedicated port.
This is plumbing for browser origin separation. There is one command
environment. No nested interpreter for containment. Keep the controller,
history and model client outside it.

Serve the [worker's own policy](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers#content_security_policy)
with external connections denied. Package runtime assets locally. Test
loading Python from supplied bytes or narrowly scoped local assets without
opening general network access. Keep preview data separate from prompts.
Check that a sample API call cannot reach the model or a real service.
Treat messages as output and proposed file changes only. No message can
launch a host command, trigger a download or select a provider. This design
addresses accidental damage. It makes no claim to contain a determined
attacker, prove guest honesty or prevent a browser crash.

## Familiar commands in a browser

Reuse [shell selection and redirects](../../src/spud/shells.js) and the
[existing tools](../../src/spud/tools.js). Keep `run` for files, `bash` for
shell text and direct language tools for snippets. Let the shell library
handle quoting, pipes and redirects. No new shell grammar in SpudCode.

| What the model tries | Candidate and feasibility | What to prove in a browser |
| --- | --- | --- |
| `bash`, including pipes, heredocs, globbing and cleanup | [just-bash](https://github.com/vercel-labs/just-bash/blob/main/packages/just-bash/README.md#browser-support) documents browser support for its core Bash-compatible interpreter, builtins and virtual filesystem. | Replay real commands. Report missing utilities and syntax differences from GNU Bash. Disable network features. |
| `node -e`, `node_e`, JS files | Native worker JS with a documented Node-compatible subset. [memfs](https://github.com/streamich/memfs) implements an in-memory Node-style fs API. | Try the shell's filesystem first. Adapt fs calls to that same tree. Test path handling, stdin, console, modules and exit status. Report unsupported Node APIs such as child processes. |
| `python`, `python3`, `python_c`, .py files | [Pyodide in a worker](https://pyodide.org/en/stable/usage/webworker.html) with [Emscripten MEMFS](https://emscripten.org/docs/api_reference/Filesystem-API.html#memfs). | Load only on demand. Test stdin, imports, aliases, syntax errors and optional packaged pytest. Synchronize virtual files both ways before the next command in a pipeline. |
| `pwsh` or `powershell` | [PSWasm](https://github.com/Ayanmullick/PSWasm) is a proof of concept for a compatible subset. | Evaluate basic pipelines, objects and file commands against the same virtual tree. Measure .NET startup. Keep PowerShell 7 and Pester on Docker where supported. |

The browser build of just-bash excludes its built-in Python, JS execution
and SQLite integrations. Test registering browser command adapters that
receive parsed arguments and stdin from the shell. Prove that a Python
write followed by `cat` sees one file. Do not maintain three competing file
trees or claim full Node support. If bridging is incomplete, offer the
direct tool and name it in the diagnostic. Never send the command to Node
on the server. Runtime availability should come from probes, not guesses.

When the model sends Bash anyway, record the attempted tool, route and
actual engine. Reuse unambiguous redirects such as a bare `run_tests`.
For mixed syntax, preserve the original command and give one short,
specific correction. No guessing by rerunning a partially executed script
in a different language. Keep raw snippets distinct from fixed verification
gates. The latter always use the trusted template definition.

## Give the shell a memory

The current [Docker prompt](../../src/spud/shells.js) says every command
starts in a fresh copy. Models still try to return to yesterday's working
directory a few seconds later. **Prototype a working directory and files
that persist for one agent turn**, including retries, in the browser.
Compare with the current snapshot behavior. Keep Docker's current default.
If this improves outcomes, evaluate the same opt-in semantics on Docker and
AppContainer without requiring a long-lived privileged host process.

| State | Lifetime and owner |
| --- | --- |
| Draft under `/tmp/project` | One shared project view for shell, snippets and file tools. The trusted tab retains revisions across turns. File tools always address project-relative paths. |
| Working directory and extra scratch under virtual `/tmp` | Persist across commands in the same turn. Reset at the next user request, project switch or explicit reset. Report the reset. |
| Variables, aliases, open handles and background processes | Initially promise only cwd and files. Report what actually survives. No requirement to keep a terminal process alive. |
| Verification | Fresh snapshot of the visible project, starting at its root. Exclude scratch, previous processes and ambient shell state. |
| Recovery | Pre-turn and pre-command snapshots live in the controller, unreachable from command paths. |

1. Start with the current project in virtual `/tmp/project`. Serialize
   mutations. Return a short status line such as `cwd=/tmp/project/src ·
   files persist this turn · offline · python3 available`. Report the
   actual cwd after each command. A `cd` inside a subshell stays local.
2. On command completion, compare the virtual project with its starting
   revision, including deletions and changes made before a nonzero exit.
   Stage valid project changes atomically in the undoable draft, so the
   next read, patch or check sees the same files. Mirror structured edits
   back before the next command. Never merge against a newer revision.
3. Keep caches, dependencies and generated binaries in scratch. Show any
   excluded paths and why. If a source change cannot be represented by
   the project format, retain the scratch copy for inspection, report the
   mismatch and block a misleading verification claim until resolved.
4. If the bot removes the entire project, show the deletion and offer
   **Undo command** or **Undo turn**. Keep the last good version. Recreate
   an empty virtual project root if needed. Never substitute a real path.
   If the worker dies mid-command, discard partial output and rebuild from
   the last committed draft. Explain any loss of temporary state.
5. At turn end, keep the draft and grouped undo. Discard scratch and cwd.
   Report discarded work outside the project. A future comparison can test
   project-long scratch if models regularly span turns.

A decisive test is three separate calls. Make a scratch directory and
enter it, write a file there, then read it by relative name. Next run a
full check. It must ignore that scratch file. Repeat in a new turn and
confirm the scratch file is gone and draft edits remain.

## Browser projects and delivery

| Proposed project | Editable files | Complete check | Use and export |
| --- | --- | --- | --- |
| `web-form` · calculator or form | `form.json`, `src/main.js`, `tests/cases.json` | Validate controls and cases, load JS function, compare each input and expected JSON result | Trusted form, text or table result, project download |
| `web-table` · CSV transformer | `columns.json`, `src/main.js`, `tests/cases.json` | Validate schema, exercise rows including empty input, compare structured output rows | Paste data, preview table, download JSON |
| `web-python` · Python applet | `form.json`, `app.py`, `tests/cases.json` | Load pinned Python/Wasm runtime, compile, call function for each case, compare JSON | Same form, source download, later an optional WASI package |

Start with `web-form`. For the meeting calculator, the form defines three
numeric fields and a currency label. The app exports `main(input)` and
returns a record such as `{"cost":240}`. The trusted renderer owns controls,
layout and event bindings. Accept a small schema of field types and bounded
plain values. Reject URLs, markup, styles, event handlers and unknown keys.
Render labels, output, exceptions and model text safely as text. Keep input
values in the tab and out of model context unless the user shares them.
Only the user can select real data, download, reset or restore.

For an HTML/DOM starter, prototype rendering on the isolated preview
origin. Require no access to the controller or broker, no automatic
downloads or external requests and a usable reset after a bad script.
Keep it separate from the existing Docker-backed `browser` ID.

### Checks and handoff

Keep [project verification](PROJECT_WORKFLOWS.md) and grouped undo.
Declare capabilities per target and template for languages, shells,
samples, gates, TDD, previews and jobs. Apply the same choices to tool
schemas, actual dispatch, hints, recovery and manual checks. Preserve
Docker command contracts. Add browser-native checks that compare returned
values to fixtures in the controller. An empty suite, runtime error or
missing result cannot certify the app.

Associate evidence with snapshot digest, template and gate versions,
target and runtime build. Invalidate on edits, target changes or import.
Ignore late results after Stop or a project switch. Compare the delivered
files against the same revision in the [security DAG](SECURITY_DAG.md).

Use the existing project file format, allowed directories, collision and
size checks for saved source. These describe which files can round-trip
through a project. They do not cap runtime memory. Start with tab memory,
an unsaved indicator and user-initiated project download. Show changes
and evidence before exporting. Do not include scratch, chat, private
inputs or credentials. Validate an import atomically into a new copy.
Refresh can lose work. The server picks a random port and
[IndexedDB is origin-scoped](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Basic_Terminology),
so durable reopen needs a separate decision.

Support using a Python applet in the browser and exporting source. A later
portable option could pair source with a pinned [Python/WASI](https://docs.python.org/3/library/intro.html)
runtime in a user-launched host runner. Verify module compatibility with
shared examples. Do not assume Pyodide and WASI packages are interchangeable.
No agent-triggered host launch.

## Windows AppContainer feasibility track

Microsoft lists Windows 8 as the desktop minimum for
[CreateAppContainerProfile](https://learn.microsoft.com/en-us/windows/win32/api/userenv/nf-userenv-createappcontainerprofile).
That establishes API history only. The [launch guide](https://learn.microsoft.com/en-us/windows/win32/secauthz/implementing-an-appcontainer)
distinguishes regular AppContainer access to shared resources from Less
Privileged AppContainer (LPAC). Neither proves a corporate policy will
allow our helper, that Python will start, or that all user data is protected.
Advertise only configurations tested with the actual helper and runtime.

**First experiment** — run a fixed Python function and JSON cases as a
standard user on Windows 11 Home and a managed Windows 11 machine without
Docker, WSL, Hyper-V setup, admin changes or policy exceptions. Use the same
pure applet contract as the browser. Compare native startup and working set
against Python/Wasm before funding broader template support.

1. Package a small signed launcher and pinned minimal runtime. Use an
   absolute trusted executable, isolated import paths, clean environment,
   no user startup files, and only explicitly inherited I/O pipes.
   Start with fixed checks. Later, probe each requested shell inside
   the restricted process before offering it. The host never imports
   project code. Do not search PATH for a user interpreter.
2. Create a fresh profile and SID, prefer LPAC with no optional capabilities,
   and grant narrowly scoped read/execute on runtime files. Pass source
   via pipes where possible. Allow no project access to the checkout,
   library or real user folders. Inventory default writable profile locations
   and shared ACLs. Verify cleanup of scratch data. No network
   capabilities, loopback exemptions or broad grants to all app packages.
3. Launch suspended with security capabilities. Before resuming, verify the
   restricted token, SID, capability set and expected LPAC state. Assign a
   [Job Object](https://learn.microsoft.com/en-us/windows/win32/procthread/job-objects)
   with a single process for the first experiment,
   no breakaway, usage accounting and kill
   on last handle close. Keep an external wall timer and bounded pipes.
   Kill on setup failure. A Job Object alone cannot protect files.
4. Run positive and negative probes with the real runtime. Refuse to enable
   the target on a failed or inconclusive probe. Surface policy blocks and
   unsupported versions without suggesting users disable protections.
   Never downgrade LPAC silently or fall back to an ordinary child process.
5. On exit, cancellation or broker death, confirm process termination and
   clean up the profile and any owned scratch. Test crash recovery and
   reparse points. Never follow guest links during cleanup. Quarantine
   incomplete cleanup and block further runs until resolved.

Record OS build and architecture, policy context, signature acceptance,
token facts, fixture results, resource limits and cleanup status without
personal paths. Test denied executable launch, nested job restrictions and
endpoint security interference. If this requires broad grants or recurring
admin intervention, keep it unavailable. Browser delivery proceeds independently.

## macOS roadmap

Browser projects are the first Mac experience. On borrowed hardware, first
run the browser acceptance suite in Safari and Chromium. For native work,
evaluate a signed app with a separately entitled XPC service against
[Apple's App Sandbox](https://developer.apple.com/documentation/security/app-sandbox)
and [privilege separation guidance](https://developer.apple.com/library/archive/documentation/Miscellaneous/Reference/EntitlementKeyReference/Chapters/EnablingAppSandbox.html).
Keep inference outside the service. Start without network, user-selected
files, app groups or inherited user directory access. Check persistent
container state between jobs, peer authentication, runtime signing,
resource enforcement, cancellation, distribution and notarization.
Verify file isolation before exposing a target. A stock Node child process
is insufficient.

## Observe resource use and let users choose

No SpudCode memory ceiling, pass/fail memory target or automatic cancellation
based on RAM. Show users what costs memory and time. They can stop the
command, release a loaded runtime or keep it warm. Browser, OS, runtime
and administrator limits still apply. The existing [Docker invocation](../containers/run.js)
already specifies `--memory 1g`. Expose that separately as a current
Docker setting and plan a user-selectable override including no SpudCode
limit. Preserve existing benchmark configurations for reproducibility.
Record the effective setting and any known external constraints.

| Show in X-ray | How to interpret it |
| --- | --- |
| Runtime version, asset transfer bytes, decoded size, cache status | Separate actual network transfer from bundle size. [Resource Timing](https://developer.mozilla.org/en-US/docs/Web/API/PerformanceResourceTiming/transferSize) can hide cross-origin sizes. Report unknown when ambiguous. |
| Download, compile, initialize, package load, first command and subsequent command durations | Separate cold and warm starts, model wait and execution. Show progress during long loads. |
| Project and scratch bytes, file counts, output bytes | Direct counts. Label as data sizes, never as total RAM. |
| Wasm linear memory where exposed | Current buffer size and observed high water mark. Excludes JS, compilation, caches and other processes. |
| Browser memory estimate where available | [measureUserAgentSpecificMemory](https://developer.mozilla.org/en-US/docs/Web/API/Performance/measureUserAgentSpecificMemory) needs a secure, cross-origin isolated context and browser support. Show scope, sample time or unavailable. Do not require it to run a project. |
| Native process or Docker measurements where available | Label working set, peak and sampling source separately. Do not compare them directly to a browser heap estimate. |

For a reproducible comparison keep Office and the same local model warm.
Record the baseline, then try JS alone, the shell, Python and optional
packages separately. Repeat with cached assets and a new server port.
Measure time to first useful result, retained memory across repeated turns
and after Stop, paging and model throughput. Use OS measurements for the
whole-machine picture. Publish observations without hardware cutoffs.
Do not load every language just to populate the picker.

## Delivery plan

| Story | Evidence to collect |
| --- | --- |
| 1 · Preserve choices | Open an existing Docker project on a Docker machine. Launch a browser project on a second machine with no Docker. Verify Draft, Workspace, CLI, benchmarks and public Pages still work. |
| 2 · Replay familiar commands | Compare real archived Bash calls with just-bash on synthetic files. Report unsupported commands, working directory behavior, pipes, redirection, filesystem changes and runtime costs. |
| 3 · Measure session state | Run matched tasks with Qwen and Granite, same model settings, budget and browser runtime, varying only fresh versus turn-persistent working state. Measure repeated path mistakes, lost writes, accidental deletions, undo, tool calls and independent grades. |
| 4 · Deliver a browser app | Run the calculator story through Session with a scripted model, then Ollama and llama.cpp. Check the cloud consent path with a mock. Observe that only inference and asset requests cross the server. |
| 5 · Exercise recovery | In a disposable virtual tree only, reproduce the reported cleanup after a failed directory change. Verify a sibling project and an external synthetic canary are unchanged, undo restores the draft, and a new check uses the restored version. Stop a looping program and continue editing. |
| 6 · Expand the catalog | Add table transforms, Python, optional pytest and measured runtime loading. Track shell compatibility and the feasibility of PowerShell and HTML preview independently. |
| W · Windows in parallel | Publish the standard-user compatibility matrix and actual runtime measurements. |
| M · Mac later | Record Safari and Chromium results and a signed helper feasibility decision on real hardware. |

Keep target, working directory, state lifetime, model location, check
outcome and errors visible. Follow the [interface rule](../../AGENTS.md).
Use at most three disclosures per screen including nested ones and one
Compact / Show all control for long views. Show file and event lists inline.
