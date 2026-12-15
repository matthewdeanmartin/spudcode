# SpudCode

A coding assistant for small local models and small projects. The classic
terminal and offline Vue UI share one agent session. The assistant chooses
its tools. The host owns the project snapshot and decides what can execute.

[Design principles](Design.md) · [Roadmap](spec/ROADMAP.md) · [Original pitch](docs/next/README.md) · [Project workflows](spec/PROJECT_WORKFLOWS.md)

## Browser demo

Run npm run demo:pages and open http://127.0.0.1:4187/spudcode/.
The [Pages build](spec/PAGES.md) includes 30 real benchmark recordings,
browser-local starter projects, editing, comparison and optional Chrome
on-device prompting. No API key or Docker installation is required.

## Quick start

Use Node 22.13+ and a local OpenAI-compatible server with tool calling.
Set the endpoint to a numeric IPv4 loopback address. The default is
http://127.0.0.1:18800/v1. A single served model is selected automatically.

```sh
node bin/spud.js --mode draft
node bin/spud.js --web --mode workspace --starter --stack python
```

Draft gives text advice only. Workspace can edit in memory. Both work
without Docker or npm install. Open the private loopback URL printed by
the web command. Keep it private and stop the process when finished.

For execution, install the locked TOML dependency and build Linux amd64
images in Docker Desktop. Ruby runs inside core. Automation adds PowerShell.

```sh
npm ci --ignore-scripts --no-audit --no-fund
node containers/managed.js build core
node containers/managed.js build automation
node bin/spud.js --starter --stack ruby
npm run web
```

Sandbox is the default. A missing image stops execution. Each run gets
a disposable copy with no network or host project mount. Shell changes
disappear. Persistent edits go through file tools. Docker isolation still
depends on a trusted host, images and Docker installation. Review exports
before executing them elsewhere.

## Work on a project

[Review eight template layouts and their gates](templates/README.md). Rebuild
core and automation after upgrading for the new directory support.

Choose a project type in a new Vue workspace, or use the interactive
classic chooser. Review the files and exact commands before creation.
Use **Run checks** or /check without a model call. To see a repair and
undo with a scripted agent and real Docker checks, run npm run demo:projects.

```sh
node bin/spud.js --templates
node bin/spud.js --web
node bin/spud.js --template flask --name "Weekly Reports"
node bin/spud.js --open "Weekly Reports"
```

Use --include NAME once per current-directory input, or --starter for
ordinary source and test files from [templates](containers/templates.js).
Only include material the model may read. Sessions hold up to 32 text files in the root and
approved template folders, 64 KiB each and 512 KiB serialized. Named projects autosave under ~/.spudcode/projects with up to 12 revisions.
Temporary work disappears when the process stops. Use Projects to name it
before closing. Files shows the current tree, search and manual editing.
Use Export to folder in a supported browser, or /save DIRECTORY in classic.
Exports go to fresh subfolders. They are copies, with no ongoing sync.

| --stack | Starter | Checks |
|---|---|---|
| python | Flask | pytest |
| javascript | Node ESM and Hono, HTML/CSS supported | node:test |
| ruby | Sinatra | Minitest |
| powershell | PowerShell 7 functions | Pester |
| bash | shell functions | Bats |
| sqlite | SQL and fixture | result comparison |

Revision history groups edits by turn. Use /history, /diff [ID], /undo or
/restore ID, or compare and restore in Vue. The last 12 snapshots live in
memory. Restoring clears conversation context and requires fresh checks.
No Git installation is needed.

Use /model to list models, /model ID to switch, /files and /show NAME
to inspect, /save to export into a fresh spud-export-* folder, /stats
for session details, /clear to forget chat history, /quit to exit.
Ctrl+C cancels a turn. The web app has equivalent task, model, file and
export controls. --task TEXT runs one task and prints the snapshot.

The [session](src/spud/session.js) sends the selected stack and tool
descriptions to the model. It reports skill names, file targets, command
errors, usage and stop reasons. Tool choices include search, exact patches,
session notes, debugging and TDD guides, execution and profile checks.
Repeated outcomes trigger guidance and then a stop. Use --fallback ID
and optionally --secondary http://127.0.0.1:PORT/v1 for one local handoff.
On a single GPU load the replacement yourself and use /resume. SpudCode
doesn't manage model weights. No cloud fallback, MCP or app-building DSL.

## Benchmark center

In the installed sandbox use Benchmarks to select a served model, challenge,
time limit and agent, guided or starter strategy. Each starts a clean
Docker project. The local tool trace, code and grade remain under
~/.spudcode/runs. Keep these private. Replay includes the proposed edit
and the resulting file for new runs. When an exact edit fails, the harness
offers checked unified hunks, retry after reading, whole-file replacement
or stopping. The model chooses.

## Tests and distribution

```sh
npm test
node test/e2e_offline.js
docker build -f containers/Dockerfile -t spudcode-worker:local .
npm run test:docker
```

The grading image is for benchmarks. These checks use fixtures and Docker
without inference. For an optional UI check, make playwright-core available
outside the product installation and run node scripts/browser-check.cjs
with Edge installed. [CI](.github/workflows/checks.yml) has no model step
or provider secrets. Automated real-model tests are explicitly opt-in, paid and
OpenRouter-only. See [agent benchmark](bench/README.md) and [results](bench/results/spud-s9.md).

On a connected staging machine archive a reviewed tag with git archive.
Install the locked package into the extracted copy with the npm command
above. Transfer that copy including node_modules, the image locks in
.smallcode/benchmarks/images and the corresponding docker save archives.
Use docker load, check IDs against trusted locks and run the offline
checks at the destination. Keep credentials, benchmark logs, model weights
and user workspaces out of the distribution. Vue is vendored with its
[license and checksum](ui/vendor/README.md). The [USWDS component styles and fonts](ui/vendor/uswds/README.md) are also local.
Rebuilds use package networks.

Use bin/spud.js for the product. The imported bin/smallcode.js and native
benchmark drivers retain host shell access for historical compatibility.
Keep those inside isolated workers. Never run generated programs on the host.

[Six sprints](spec/SPRINTS.md) · [Provenance](NOTICE.md) ·
[MIT](LICENSE) · [SmallCode MIT](LICENSE.smallcode)
