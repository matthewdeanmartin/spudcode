# Six sprints · Projects that can be benchmarked

The [sandbox epic](DOCKER_FREE_SANDBOXES.md) describes the wider roadmap.
These six increments focus on browser development and matched trials.
The [navigation proposal](WEB_HIERARCHY.md) remains separate.

| Sprint | Deliverable | Acceptance |
| --- | --- | --- |
| 1 · Contracts | Separate task, template, execution target and tool menu. Define a meeting calculator. | The same inputs grade multiple implementations. Public examples and nine private cases have separate owners. |
| 2 · Browser execution | Run JS, WebAssembly text and Python in disposable Chromium workers. | Known good and broken examples differ. Code never runs in the model broker. Stop can terminate a loop. |
| 3 · Agent tools | Use the existing Session, file edits and examples with optional browser Bash. | Observe cwd and scratch across calls, reset between attempts, keep checks independent. |
| 4 · Working projects | Provide a Docker-free web entry, model connection, editing, preview and portable files. | Complete a task in a tab, use it and reopen an export. Existing Docker and Pages entry points survive. |
| 5 · Benchmarks | Adapt existing challenge behavior to browser inputs and add a paired campaign. | Identical task and runtime in each pair, record tool use, score, cost, elapsed time and artifact. |
| 6 · Evidence | Run the twenty non-control candidates, inspect recordings and publish a reproducible comparison. | Separate provider problems and incomplete pairs from graded failures. Show assignment and actual shell use. |

## Project catalog

Keep the eight [Docker starters](../../templates/README.md) intact. A project
type describes what the user edits and runs. A challenge supplies examples
of a behavior. A benchmark measures one or more attempts under a defined
budget. A shell is an optional tool within a target.

| Project | Editable logic | Interface | Intended use |
| --- | --- | --- | --- |
| Web application | HTML, CSS and JavaScript | Browser form and pure JS function | Calculators, local text tools and state transformations |
| Meeting form | Generated HTML controls, CSS and JavaScript | Submit a rendered form through trusted bindings | Measure whether an agent can deliver all three files |
| WebAssembly function | WebAssembly text compiled locally with WABT | Numeric function called by the browser | Small portable calculations, including cost and rounding |
| Browser Python | Python source with Pyodide | JSON input and result | Data processing, scripts and Python applets without host Python |
| Docker Python | Python in the installed image | Same calculator contract | Native interpreter reference with disposable files |

Use the same functional score for a given challenge. A score for a function
does not measure visual polish or imply an app is safe to run on the host.
WAT is deliberately a numeric interface. Do not pretend a string-based CLI
works unchanged on a WebAssembly function with no string ABI. Keep the
original Docker suite as a separate series. Keep new browser recordings
separate from old CLI grades even when they share a rubric.

Later candidates include SQLite reports, drawing and tabular data projects,
PowerShell and Windows AppContainer. See the [security DAG](SECURITY_DAG.md)
for proposed delivery review. None is a prerequisite for comparing tools.

## Delivered interfaces

- [Browser editor](../../docs/browser-projects.md) with built-in tasks and custom examples. Shell scratch persists within a task. Only file edits enter the project.
- [Installed benchmark selection](../../docs/benchmarks.md) with three separate choices for challenge, compatible project type and command access.
- [Shared applet definitions](../../ui/applets.js) and [private behavioral checks](../../bench/applet-grader.js). The WAT and rendered form tracks are specific to the calculator benchmark.
- [Paired campaign](../../bench/applets.js) and [results](../../bench/results/applet-trials.md). The original four Docker challenges have a separate [template baseline](../../bench/results/double-potato.md).

## How to use the measurements

Start from the behavior the user needs. Choose an implementation that
can express that behavior, then compare models within that combination.
The installed benchmark form uses the same Session as ordinary agent
tasks. The private grader runs after the last edit. Each downloaded
project starts an independent draft and retains no grade.

| Challenge | Browser adaptation | What remains outside this grade |
| --- | --- | --- |
| Meeting calculator | Compare cents and rounding in JS, WAT, Pyodide and Docker Python. A fifth track submits an actual HTML form. | Visual polish, deployment and currency localization |
| Second Date | Send a transcript to JS or Pyodide and apply the original output checks. | Process startup and terminal integration |
| Reader | Supply text, page settings and bookmarks to JS or Pyodide. Check the rendered lines and returned state. | Opening host files and persistence across restarts |
| Password generator | Check policy, impossible inputs and output variation in JS or Pyodide. | Entropy analysis and security review |
| Kiosk blog | Give JS or Pyodide the posts and one action, then check the resulting posts and comments. | Networking, storage and the visitor interface |

The first campaign covered all thirteen combinations, with and without
Bash, for each of the twenty candidates in the existing Double Potato
cohort. Luna and Haiku were excluded. There was one attempt per condition.
These are screening results. Repeat close comparisons on the intended
machine before standardizing on a model.

For calculators, supply the controls by default. In the form track, 20
of 40 attempts failed the initial check for a form, submit control and
output. For a kiosk, try Pyodide first if startup time is acceptable.
It produced 30 perfect attempts out of 40, compared with 11 in JavaScript.

Keep Bash optional. The recorded browser shell handled file utilities.
The editor now also supports limited Python and JavaScript commands.
Choose **Bash with browser Python and JS probes** for a follow-up trial
with that menu. The history table keeps the three conditions separate.
