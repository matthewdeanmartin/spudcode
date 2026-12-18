# Artifacts — From agent output to usable software

A benchmark-first workflow needs to answer three questions. What did this model produce? Can I try it? Can I keep a good result without changing the original?

A project owns the working files. A conversation retains the final file tree from its latest completed task. A benchmark attempt retains its own submission. A recording explains how the result came about. Preview and export operate on the selected tree. Opening the viewer is read-only.

## Sprint 1 · Preserve the result

Capture the files, producer, time, project type, execution environment and end event on the conversation. A subsequent task in that same conversation replaces its final snapshot. Project edits, undo and other conversations leave it alone. Derive benchmark artifacts from retained submissions, including legacy single-file solutions. Separate starter files and investigation fixtures from submitted code.

Acceptance check — Reopen a project after two conversations and a manual edit. Each conversation shows its own last result. An old trace without source never borrows current project files.

## Sprint 2 · Make results discoverable

Give installed project files, session snapshots and benchmark submissions a common artifact panel. Link to it with `?view=artifact` and preserve the route back to the report. Carry availability through the private inventory and provide **With final artifacts** in Analytics and Benchmarks.

Acceptance check — Select a low-scoring attempt, read its files, return to the recording and revisit the artifact without inference or execution. Public replays expose no private source.

## Sprint 3 · Try a website

Recognize the browser template and compatible `index.html` projects. Resolve local styles and scripts from the selected snapshot and bundle relative modules. Use a short-lived, single-use URL on the isolated asset server and a sandboxed iframe. Surface errors as text. Show unchanged starter status, viewport widths, restart and stop.

Acceptance check — Click through a multi-file website, verify the frame cannot read the parent document, check a missing import and a thrown exception, then stop. The project stays unchanged.

## Sprint 4 · Choose a runner by project type

Display the agent environment separately from the artifact runtime. Use the browser worker contracts for JS, meeting forms, Pyodide and WAT. Allow a Python CLI to run with Pyodide or Docker where available. Use disposable Docker workers for scripts, reports and HTTP test clients. Unknown shapes remain readable and downloadable.

Acceptance check — Try sample input, see output or diagnostics, and verify the edit-only server rejects Docker runs. Check Flask, Hono and Sinatra using local GET requests without publishing a port.

## Sprint 5 · Export and continue independently

Offer source ZIP, a user-selected fresh folder when supported and standalone HTML for compatible websites and JavaScript applets. Keep transcript data out of source downloads. Create independent named projects or editable browser drafts. Preserve the CLI's explicit directory workflow.

Acceptance check — Verify ZIP paths and contents, operate the downloaded calculator offline, and open a fork without replacing an existing project. No default web export writes beside the launcher.

## Sprint 6 · Clarify sessions and handoff

Keep replay downloads distinct from software downloads. Show recent conversations with activity and recent attempts, a secondary copy link, and useful recovery for empty or expired links. Use **Download interactive replay** for the offline session viewer. Document project types, environments, handoff and the distinction between a live file tree and a snapshot.

Acceptance check — A new session offers a task entry point. A completed session exposes its result and replay separately. The public demo continues to work without an installed runner.

## Boundaries

The next experiment can compare three independent candidates with an inexpensive-first escalation strategy against frozen acceptance cases. Measure total cost per accepted result, counting rejected attempts. This work adds no automatic spending, candidate orchestration, Git history or per-turn archive. Functional grades and [handoff review](SECURITY_DAG.md) answer different questions.

Run `node --test test/spud-artifacts.test.js` and `node test/artifact-browser.cjs`. The browser check uses fixture code and a temporary project library.
