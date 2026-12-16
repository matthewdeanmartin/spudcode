# SpudCode roadmap

These are planned changes following the [six initial sprints](SPRINTS.md).
The [design principles](../Design.md) define which workloads we support.

See [Pages delivery](PAGES.md) for the current demo. The public site is self-contained.

## 1. Let visitors try a small project in the browser

The static Vue demo uses Eliza and bundled benchmark replays. Keep it usable
without an account, network services, Docker or inference. Requests to
external services, model downloads and browser model APIs are outside the
GitHub Pages demo. Only the installed app connects to local providers.

For each installed feature, supply a safe exercise or clearly labeled
recording. Keep browser project edits local. Show changes and make reset
easy. Use scripted tests in CI and keep real providers and keys out of it.

## 2. Calibrate small projects by stack

Keep current limits while collecting evidence. Use Python, JavaScript,
Ruby, PowerShell, Bash and SQLite examples. Include scripts, small app
features and repairs described by a symptom and a failing example.

- Hold behavior fixed while splitting the same implementation into
  different numbers of modules. Separately vary fixture bytes and the
  number of files required to solve a task. Include cases near the current
  limits. Record rejected inputs separately from model failures.
- Track file count, source and fixture bytes, lines of code, peak input
  tokens per request, files read and changed, diagnostic volume, worker
  startup and test time, total duration, tool calls and verified outcomes.
- Run the same model cohort on matched cases and check proposed defaults
  on held-out tasks. Keep defaults provisional where evidence is sparse.
  Publish the results and the rationale per stack.

## 3. Make project budgets adjustable

Apply one shared policy to imports, starter files, edits and exports
across the CLI and Vue. Display active defaults and any user override.
On failure, name the affected file and show actual and allowed sizes.
Offer a smaller scope or an explicit adjustment. Only the user may raise
the budget. Show the same interaction in the browser demo.

**Done when** boundary tests cover exact limits, one unit over, multibyte
text, replacement edits and invalid settings. A rejected change leaves
the prior project intact. Raising a project limit grants no additional
host access. Large-repository search remains outside the benchmark suite.

## Specification Projects · coding through benchmarks

A user describes a small app, chooses a supported template and approves examples of correct and incorrect behavior. The acceptance suite belongs to the user. The generated project never gets write access to the evaluator. A run should produce a usable project, a reproducible grade and evidence the user can inspect.

1. **Author and calibrate.** Offer a plain-language brief and a short TOML manifest pointing to fixtures, required interfaces, timeouts and a supported test runner. Let a model propose cases for review. Allow a human to supply a reference solution. Check that a blank project, a constant answer and a deliberately broken implementation fail meaningful cases. Flag ambiguous requirements and flaky checks. Freeze the accepted suite and record its hash.
2. **Build and compare.** Run the current model in fresh sandbox projects under an explicit time, cost and attempt budget. Keep examples and hidden grading separate. Offer fresh starts or repairs of the model's own candidate with bounded diagnostic feedback. Keep the best verified artifact and the full trace of each attempt. Jobs can continue unattended.
3. **Promote and iterate.** Rank by required behavior first, then optional checks and user-selected tie breakers. Show incomplete outcomes and costs. Let the user compare files and open sessions before promoting a snapshot to an ordinary editable project. Retain regression tests, the original specification and provenance. Export to a chosen location without overwriting existing work.

First milestone: reproduce a small Python CLI project from a user-authored brief, examples and hidden checks without editing SpudCode. No cloud dependency, new workflow language or automatic execution of candidates on the host. Changing a grader creates a new version. Keep old scores visible.

## Safety Epic (backlog only)

Explore benchmark reviews by a stronger model for safety issues in generated applications. Additional security checks, evidence requirements, evaluator choice and scoring are TBD. No implementation scheduled.
