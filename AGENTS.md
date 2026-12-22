SpudCode helps someone with an ordinary, possibly offline computer turn a small, well-described office job, usually messy spreadsheet or document data they are not allowed to upload, into a checked result or a reusable browser tool, using plain code where that is enough and a small local model only where it helps.

# What agents get wrong here

- **Everything users run is in the browser.** Docker, host shells, the terminal app and server-side projects (Flask, Hono, Sinatra, Python command line) are gone. Do not bring them back, plan for them or document them. `docker`, `sandbox` and `wasm` survive as IDs only so old saved projects and benchmark records still open.
- **`spec/archive/` and `bench/results/` are history.** They describe what was true then. Take direction from [Design.md](Design.md) and [spec/ROADMAP.md](spec/ROADMAP.md).
- **User data stays on the computer.** Never send a user's rows, documents or resume to a hosted model, and never make a hosted model a silent fallback. Features for confidential data must refuse any endpoint except `127.0.0.1`. Tests, stories and screenshots use invented data.
- **Try plain code first.** Parsing, filtering, sorting, totals and layout need no model. Models under 8B are for reading and labeling text in small pieces, with code checking the answer. At best they write a one-page calculator, and not every time.
- **Hosted scores say nothing about a laptop.** Say which hardware a result came from.
- **SpudCode is for strangers.** Tools for one person's situation go in `examples/`, not on Home or in the README.
- **Editing mode depends on the model.** Small models return whole files. Stronger ones make edits. Use `Presets.editing` instead of hard-coding either.
- **Limit benchmarks by output tokens, not minutes.** The default is 16,000, thinking included. A time limit makes the same model look smarter on a faster computer. Never compare token-limited runs with older time-limited ones.
- **Never show hidden check results to the model.** Grades for each save are for the person watching.
- **More benchmarks and settings are not progress.** Prefer finishing a task someone has.

# Interface

- At most three expandable sections per screen, counting nested ones, and only for information most people can skip. Never hide each event, file or message behind its own click. Long views get one Compact / Show all control. Errors stay visible.
- Reuse the controls in `ui/components.js`. Put links and buttons that sit side by side in `toolPanel`, or they run together. No browser alert, confirm or prompt.
- New components and pages need an entry in `storybook/inventory.js` and a story that runs production code. Read [the interface skill](.agents/skills/spudcode-uswds/SKILL.md) first.

# Check your work

Pick the smallest gate that covers the change. Browser suites are slow, and rerunning them after small edits wastes most of a session.

- **While editing:** `npm run check:quick`. All unit tests, under 20 seconds.
- **Before a commit:** `npm run check`. Unit tests plus only the browser suites your changed files can affect. It skips a suite that already passed on the same files, so run it once at the end instead of after every edit.
- **On push:** GitHub Actions runs everything. Do not run `npm run check:full` locally unless you changed a grader, the release or the checks themselves.
- `node scripts/check.cjs --list` shows what would run and why. `--suites reader,design` reruns named suites after a failure.
- A new source file runs every suite until it has a rule in `scripts/check.cjs`. Add one when it clearly affects only a few.
- After editing `docs/`, `ui/help.js` or the capability catalog run `npm run build:handbook`, then commit `docs/handbook.json.gz` and `llms.txt`. Build Pages only after that finishes.
- Edit `scripts/demos/`, not `docs/tour.md`, which is generated.

# Where to read more

Open the matching `SKILL.md` under `.agents/skills/` when changing the session loop (spudcode-core), project types (spudcode-templates), graders (spudcode-challenges), model connections (spudcode-providers) or offline docs (spudcode-release). `skills/` and `operator-skills/` are written for models using the product, not for contributors.
