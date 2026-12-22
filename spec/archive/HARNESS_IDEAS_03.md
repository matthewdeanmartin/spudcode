# Recovering from tool invocation errors

Status — Proposal. Extend the [session brief](HARNESS_IDEAS_02.md) and [progress monitor](HARNESS_IDEAS_01.md) with targeted help when an agent cannot use an offered tool.

## Two ways an edit never starts

In the [CLI reader run](https://spudcode.local/#/viewer/bench/suite-reader-9), the agent read the starter successfully. Four writes failed validation with `Missing string content`. Creating directories in the shell did nothing to supply the argument. The third failed write to the same test path triggered the stall guard. The starter survived unchanged.

In the [password generator run](https://spudcode.local/#/viewer/bench/suite-password-7), no tool call reached the dispatcher. The final answer contained a fenced list with the string `list_files`. A validator that only sees dispatched calls cannot help here.

Both deserve intervention before any language-specific debugging. Keep the distinction between a response with no recognized call, a rejected call, a failed execution and a failed check.

## Before dispatch

Apply this guidance only when the task requires a saved change, the relevant tools are available and the current snapshot still lacks the required change. Respect explicit requests to explain, plan or stop.

When the model returns text without a recognized call, use the existing verification retry to report the missing action. If the response mentions an offered tool, remind the model how to invoke it. Do not execute prose, examples or arbitrary fenced code. Preserve genuine blocker reports.

> No tool ran. The starter is unchanged. Invoke the offered `list_files` tool with an empty argument object through the tool interface. Writing its name in your answer does not call it.

Use the named tool only when grounded in the response or the project workflow. If the next response also fails to invoke a tool, report the specific blocker. Keep this retry bounded within the existing budget.

## At argument validation

Return a structured reason from `src/spud/arguments.js`. Include the offered tool, failing field, expected type, whether the field was absent or invalid, and safe facts about the target if known. Retain validated fields for diagnostics without passing a partial call to the executor.

1. On the first rejection, name the field, its type and the effect on the workspace.
2. On the second equivalent rejection, render a short example from the current schema. Reuse a validated path when available. Label placeholders clearly.
3. Before the stall threshold, offer an applicable alternative if one exists. For example, a previously read file with a known anchor can be edited with `patch` if offered. Give the model one opportunity to act on the advice within the existing turn and tool budgets.
4. Stop or hand off on continued failure. Include the unresolved validation issue and the last confirmed workspace state.

Example after the reader's second failed write

> `write_file` requires both `path` and `content` in one call. The saved file already exists and remains unchanged. Replace the placeholder with the complete file text.

```json
{"path":"tests/test_cli.py","content":"<complete replacement file text>"}
```

Never invent missing content, substitute an empty string, relax permissions or write a placeholder. Preserve explicit valid values, including an intentional empty string when the schema allows it.

## Counting failures

Track repeated validation problems by tool, field and reason across targets. A successful unrelated shell command does not repair a malformed write. Clear the diagnostic once the relevant call passes validation. Track any subsequent execution failure separately.

Coordinate `src/spud/session.js` and `src/spud/recovery.js` so the specific hint reaches the model before termination. If the third identical call already ends the session, deliver the alternative on the second rejection. Avoid resetting the general loop guard on each hint.

## What a replay should show

Record a small structured event for each response, including turn, native call count, extracted call count, dispatch count, validation reason, saved-change count and retry decision where applicable. Distinguish unavailable evidence from a known zero. Record the failing public gate and whether the snapshot changed. Preserve the original stop reason and score.

Use allowlisted labels and counts in public replays. Keep raw prompts, arguments, generated code, paths and reply text out of public exports. Keep detailed transcripts subject to the existing local recording settings.

## Acceptance tests

- Replay the reader sequence. The first failure identifies `content`, the second shows the schema and the existing file remains untouched. A successful corrected write clears the validation streak.
- Cover a missing field, wrong type, unknown field, conflicting aliases, a changed target and a tool unavailable in the current phase.
- Replay the password run's recorded final answer. A fenced tool name causes no execution. With a retry available, the agent receives a tool-use reminder. Normal explanatory answers and verified completions receive none.
- Verify that a corrected native call executes once, retry limits hold and public replays reveal no free text. Measure successful recovery, calls to first saved edit and added token cost across models.
