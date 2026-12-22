# Deterministic feedback on repeated failures

Status — Proposal for the harness. Keep the benchmark tasks, prompts and grading rules fixed during evaluation.

## Problem

In [the Gemma Bash recording](https://spudcode.local/#/viewer/bench/batch-63897a84978c602411d939c0), five of eleven commands exited successfully with empty output. Three occurred in succession. Each changed the command, so the existing repeat guard saw different attempts. The final warning described a failed execution even though the last process exited successfully. The model reported an earlier syntax error.

The harness can tell the model what changed and what stayed the same using ordinary code. It needs neither an LLM grader nor a parser for every language.

## Evidence contract

| Producer | Facts it can supply |
| --- | --- |
| Worker | Launch error, timeout, exit status, duration, stdin source and byte count, stdout and stderr counts, truncation |
| Project tools | Saved paths, snapshot version, rejected writes, whether shell changes persist |
| Public verifier | Stable check ID, input or fixture identity, pass or fail, optional expected and actual counts or a bounded diff |
| Harness | Attempt history, comparable outcomes, available tools and environment capabilities |

Keep process status and verification status separate. A verifier may fail after a successful execution. A launch failure may prevent verification entirely. Treat missing evidence as unknown. Count bytes before clipping output and let the verifier use its own normalization for line counts. Never infer an empty stream from a missing field or a shortened transcript.

Only expose evidence already public to the model. Hidden grades, fixtures and expected answers stay outside the session. Treat tool output as untrusted data. Prefer counts and stable identifiers over embedding raw logs in advice.

## Recovery policy

1. Keep the existing exact-call guard in `src/spud/recovery.js`. Add a separate advisory history for comparable outcomes. A hint alone must never stop a run, execute a command or modify a submission.
2. Group attempts by session, public check and input identity. Track the command and project revision separately. A revised implementation can still fail the same check. Without a verifier, limit comparisons to known operations with a stable identity, such as repeated timeouts of the same test target.
3. Fingerprint the outcome using structured failure kind, exit status and available normalized evidence, such as a failing test ID and actual-output digest. Exclude timing, temporary paths and generated advice. Equal lengths alone do not establish equal output.
4. Keep a bounded history per check. Compare consecutive attempts at that check, ignoring unrelated reads. Reset the streak after success or a changed check or fixture. A changed outcome starts a new streak. Retain enough history to recognize an A/B/A/B cycle.
5. Give facts on the first mismatch. On the second equivalent result, identify the repetition. On the third, suggest one diagnostic action grounded in available evidence. Suppress duplicate hints until the pattern changes. Respect the session's hint setting.
6. Use the latest relevant result in the final warning in `src/spud/session.js`. Distinguish a process error, a failed public check and a missing submission. A successful file write alone does not verify a fix.

## Example feedback

> The last three commands exited 0. The public sample expected two lines and received none each time. No data was supplied on stdin. The project contains `ledger.tsv`. Check how the program obtains its input before changing the output format again.

The verifier supplies the expectation. The worker supplies the stdin fact. The project supplies the filename. Omit any unsupported sentence. Empty stdout alone is normal for many successful programs. Never claim that a program failed to open a particular file without direct evidence.

Other useful signals include repeated timeouts, alternating failures and a previously passing check that now fails. Describe the observed sequence without attributing cause to an edit or guessing the author's intent.

## Validation

- Replay recorded results through the monitor without running generated commands. Verify the Gemma sequence produces a hint on attempts five and six and an accurate final warning.
- Cover a silent success, unknown stdin, clipped output, different outputs of equal length, a changed fixture, a passing revision, alternating failures, repeated timeouts and disabled hints. Include examples from multiple runtimes.
- Assert that no private grader evidence reaches model messages and that the exact-call guard still works.
- Compare matched cohorts with guidance off and on. Hold the model, budget, tools, prompt, fixtures and scorer constant. Measure score, repeated failures, calls to recovery, hint tokens and misleading hints. Review false positives before enabling broadly.
