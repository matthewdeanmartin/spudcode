# Starter projects and gates

These are ordinary source trees. Open any linked directory to review
the exact files copied into a new project. Each includes a framework shell
and a smoke test. Add behavior and corresponding tests together.
An unchanged scaffold can show environment readiness only. New
features can add files in the same directories. Keep the entry and the
named test file, since the layout gate requires both.

| Project | Entry | Build check | Test gate |
|---|---|---|---|
| [Python CLI](python-cli/) | main.py with argparse and app.py | compileall | pytest in tests/ |
| [Flask](flask/) | app/__init__.py application factory | compileall | pytest with the Flask test client |
| [Browser JS](browser/) | index.html loading src/main.mjs | module reference and JS syntax | node:test on pure logic |
| [Hono](hono/) | src/index.mjs | JS syntax | node:test using app.request |
| [Sinatra](sinatra/) | app.rb | ruby -c | Minitest with Rack::Test |
| [Bash](bash/) | bin/main.sh and lib/app.sh | bash -n | Bats in test/ |
| [PowerShell](powershell/) | src/Invoke-Task.ps1 | parse script blocks | Pester in tests/ |
| [SQLite](sqlite/) | schema.sql and queries/report.sql | create schema in memory | seed, run, compare ordered JSON rows |

The [catalog](../src/spud/catalog.js) defines the precise commands outside
the editable project. Model edits cannot redefine the command. Each gate
gets a fresh Docker snapshot. No network install, long-running service,
browser driver or Git checkout is needed. The browser gate checks JavaScript
and the entry reference only. UI behavior still requires separate review.

Run `node containers/smoke-templates.js` with rebuilt core and automation
images, or append a template ID to check only that one. The control runs
every starter, corrupts its expected answer in memory and requires a
failure. Passing a model-written test is useful feedback but does not
establish task correctness. The benchmark keeps its own oracle.

The host supplies a small set of approved directory names. Imports using
--include remain single files in the launch directory. Export writes a
new tree. Projects keep the 32-file and byte budgets.
