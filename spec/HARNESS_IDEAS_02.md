# A contributor guide for the coding agent

Status — Proposal. Companion to [deterministic feedback on repeated failures](HARNESS_IDEAS_01.md).

## What the agent needs on arrival

A human contributor looks for CONTRIBUTING.md to learn where changes belong, how to run tests and which environment assumptions matter. Give the agent the same orientation in a short session brief. Generate it from the active project and tool configuration. Keep it outside the submitted files. Respect existing project instructions and avoid creating or overwriting a repository guide.

In the [Kiosk blog recording](https://spudcode.local/#/viewer/bench/batch-56c198da31c20da265e6faa7), Ministral 3B saved four files in its first five calls. It spent the remaining calls trying to set up or invoke tests. Six commands timed out. It never called the available `run_tests` tool. One useful error in the saved test file got lost among failures involving a temporary path.

## Example brief for that workspace

> Save all four requested files at the project root. Use `write_file` with both `path` and `content` in one call. Supply the complete file text. Use `patch` for a smaller change.
>
> Each shell call starts from the saved project. Files created in the shell disappear when the call ends. The worker is offline. Package installs are unavailable.
>
> Use the built-in Node test runner with the requested fake storage. Call `run_tests` to check the saved project. After a failure, edit the reported file and rerun the check.

The flat layout belongs to this workspace. A Python starter with a saved `tests/test_cli.py` should name that path and its own test runner. Never teach a global ban on subdirectories.

## Build the brief from facts

| Source | Include when known |
| --- | --- |
| Project and task contract | Entry point, editable paths, required deliverables and existing test target |
| Offered tool schemas | Preferred edit operation, required argument names and whether the operation replaces a whole file |
| Worker capabilities | Persistence boundary, working directory, network and package constraints |
| Stack adapter | Configured public check, its scope and the supported test runner |

Keep the brief to a few lines. Replace overlapping boilerplate in the existing session instructions. Include only tools offered in this phase. Refresh relevant facts when the workspace or tool set changes. Keep private grading inputs and results out of the brief.

## Recover at the point of failure

Use the same facts to give one specific next action. A long guide repeated on every turn would consume the context needed for the task.

| Observation | Harness response |
| --- | --- |
| A write failed argument validation | Identify the rejected field, its required type and the effect on the saved file. Show the call shape on repetition. Never synthesize missing file contents. |
| An attempted run targets a path absent from the saved snapshot | Mention the rejected write or temporary shell lifetime if relevant. Identify an existing test target when one is configured. |
| Package setup is unavailable | Reuse the offline preflight in `src/spud/shells.js`. Point to an available verification tool. |
| All required files have been saved | Where the workflow authorizes automatic public checks, run the configured check once per relevant revision. Otherwise suggest the available check. |
| A later operation fails for an unrelated reason | Retain the earlier diagnostic with its check, path and revision. Summarize it once if the agent stalls. |
| The remaining budget is low and repeated attempts have made no progress | Report the remaining calls or turns, the last saved change and one unresolved check. |

Track rejected calls, successful shell commands, saved changes and verified revisions separately. A successful shell command cannot establish that an edit persisted. Mark diagnostics stale when relevant inputs change. Clear them after a passing recheck. Keep unrelated read operations from erasing useful evidence.

## Division of responsibility

The harness handles orientation, validation, revision tracking, reminders and scheduling. Stack adapters supply commands and parse diagnostics where supported. The project defines public requirements. The agent chooses the implementation. Preserve the verification boundaries of each benchmark mode.

## Evaluation

1. Test brief generation for a flat project, a nested starter and a session with no shell or test tool. Check for conflicting instructions and unavailable tools.
2. Replay the kiosk trace to verify that rejected writes remain visible, temporary files stay outside the saved inventory and the error in `store.test.mjs` survives an unrelated missing-file failure.
3. Replay the [CLI reader trace](https://spudcode.local/#/viewer/bench/suite-reader-9) to verify that a rejected write points to the required content field and that a successful `mkdir` does not count as an edit.
4. Compare the current harness, the brief alone, contextual feedback alone and both together. Keep tasks, models, budgets, tools and grading fixed. Measure time to first saved change, successful test invocation, repeated rejected calls, timeouts, no-submission rate, score and added tokens.
