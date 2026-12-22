# Observability epic • sprints 31–36

A person looking at a failed session must be able to tell what the model knew, what it asked for, what changed, which checks ran on those files and where the time went. The harness owns execution evidence. A model answer or memory note is a claim.

## 31 • Follow one tool call
Keep the model reply number, position and size of each batch, call ID and argument source. Pair worker starts, outputs and rejected inputs with their request. Give a valid location after a path error. Reproduce a malformed call and a missing file without invoking a worker.

## 32 • Show the edit
Record the actual changed lines and project versions at mutation time, including manual and automatic restoration. Mark no-ops. Preserve the edit even when a subsequent check is interrupted. Keep observations out of the model prompt.

## 33 • Account for time and proof
Separate exit reason from verification. Track each task, model wait, first save, first successful run and tests, failed attempts and no-ops. Invalidate stale checks after edits. Never award a pass for a memory note, scaffold or untested answer.

## 34 • Make a readable record
Ship one human report for Markdown and terminal users. Include arguments, outputs, worker errors, diffs, model batches and answers in order. Support earlier X-rays and explicitly flag missing evidence. Keep JSON as a private lossless companion.

## 35 • Put evidence on screen
Default to a readable running log with failures, targets and change previews. One Show all reveals all details. Keep errors navigable and make the run verdict visible beside the answer. No per-event disclosures. Provide a dedicated session viewer with overview, run map, timeline, failures, files, statistics and raw events. Make each graphical step open the matching evidence.

## 36 • Replay an incident
Export the interactive viewer as a single portable website, alongside HTML, Markdown and JSON. Read a private session export locally, with no network request. Test a single reply that retries bad code, targets an illegal directory and claims success. Exercise browser and CLI paths and verify that public benchmark summaries stay private-data free.

## Reference incident

A flat Python session saved a script in 26 seconds. The next reply bundled 16 calls, including an unchanged rewrite, a broken patch, test operations in a forbidden directory and a note claiming a test existed. No call in that reply could react to another result from the same reply. The session ended with failed checks and a confident answer. Use synthetic fixtures. Keep private exports outside source control.
