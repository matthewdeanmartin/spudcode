# Project selection and verification

SpudCode offers [eight starter projects](../templates/README.md). The
catalog and checks are ordinary JavaScript functions. Template files are
ordinary source. There is no generator language or project-side command
configuration.

## Choose a starting point

Start the classic client with no arguments for the interactive chooser.
Pass --templates to list IDs or --template browser to choose directly.
The Vue client shows a picker in an empty session. Expand the starter to
see each source file and the exact gate commands before creating it.
Choose once per session to avoid overwriting work. Export and open a
fresh session to change projects. Workspace mode allows review and edits
without a Docker worker. Draft has no project.

Use /check or **Run checks** for a manual run without inference. For an
interactive example run npm run demo:projects. The walkthrough uses a
scripted test-first edit, real Docker gates and grouped undo. It makes no
model requests. It requires an installed worker. The standalone browser
demo described on the roadmap remains separate.

## Decisions during a turn

```mermaid
stateDiagram-v2
  [*] --> Scope
  Scope --> Work
  Work --> Inspect
  Inspect --> Work
  Work --> Edit
  Edit --> Work
  Work --> Probe
  Probe --> Work
  Work --> Verify
  Verify --> Work: intermediate pass
  Verify --> Recover: missing path or failed check
  Recover --> Layout
  Recover --> Syntax
  Recover --> Tests
  Layout --> Work
  Syntax --> Work
  Tests --> Work
  Recover --> Work: other diagnostic
  Work --> Handoff: stalled and local replacement ready
  Handoff --> Work
  Work --> Deliver: stop or partial
  Recover --> Deliver: retry exhausted
  Verify --> Deliver: completion passes
```

The model can read, search, edit, run a sample or choose an individual
layout, syntax or test gate with run_gate. The complete run_tests tool
checks mandatory paths, then build, then tests. An individual check
cannot certify the project. Check failures are evidence for the model,
which can change its next action. The full suite runs on the first
complete edit and at proposed completion. The session offers at most
two completion redirects and stops repeating a failure for unchanged
content. Tool, turn and elapsed-time budgets remain independent.

Edits invalidate verification. If the agent stalls or exhausts the turn
or tool budget with stale evidence, the session checks the latest files
within the time remaining. Cancellation stops work. A previously checked
version from that turn can be selected if later changes fail. The last
attempt remains in history. An explicit restore clears evidence and chat.
All checks run against isolated snapshots. A successful check is evidence
about the supplied cases, never a guarantee of product behavior.

## Delivery record

| Tag | Scope |
|---|---|
| spud-s7 | Kiosk benchmark adapter and Docker controls |
| spud-s8 | Bounded snapshots, diff and grouped undo |
| spud-s9 | Public checks and recovery, both benchmark cohorts |
| spud-s10 | Eight source layouts and gate definitions |
| spud-s11 | CLI and Vue selection, individual gates and manual checks |

See the [two-app report](../bench/results/spud-s9.md). The final two
sprints were checked with fixtures. They were outside the measured cohort.
