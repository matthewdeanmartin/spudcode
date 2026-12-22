# 06 — Optional expectations for Bash and evidence of verification

Status — Implemented for sandbox Bash and the direct run tool. Expectations are optional. Use `run_gate` with `{"gate":"stability","repeat":3}` to sample the test suite on fresh copies. The default is three runs and the allowed range is two to five. Identity comparisons depend on the names and counts the runner reports. Model adoption and score impact remain unmeasured.

## The missed failure

[Ministral 14B scored 6/9 on Password Generator](https://spudcode.local/#/viewer/bench/batch-a2f0aa29ed493b9b8f414f52). Both public examples passed. On turn eight it requested length one with two required classes. The command exited zero and printed two characters. The agent overlooked this. It also wrote a test requiring rejection of long passwords even though its generator sampled with replacement.

A declared expectation can catch the first mistake. The second requires independent requirements or review. Passing an agent's own assertion establishes only that particular prediction.

## Small first version

Allow a sandbox Bash request to carry an optional object named `expect`. A caller declares the expected observation before execution.

```json
{
  "command": "python3 main.py --length 1 --classes lower,upper",
  "expect": { "exit": "nonzero", "stdout": { "empty": true } }
}
```

| Field | Semantics |
| --- | --- |
| `exit` | Integer exit code or the literal `"nonzero"`. Default to zero when an expectation is supplied without an exit rule. |
| `stdout.empty` | Boolean. A single newline is output. |
| `stdout.equals` | Exact captured text, including the terminal newline. |
| `stdout.contains` | Nonempty literal substring. No regular expressions. |
| `stdout.lines` | Nonnegative integer. Empty output has zero lines. Count the final unterminated line and count CRLF as one line break. |

Require at least one rule. Accept at most one stdout predicate initially. Bound literal operands to 512 UTF-8 bytes. Reject invalid fields, duplicate keys, invalid types and empty expectations before dispatch. Reject expectations attached to a command redirected to a different tool. Extend the nested schema, argument validation, repair and replay paths together. Today's flat string validation cannot support this shape by itself.

Evaluate the final process result once, before formatting or clipping the transcript. Preserve the existing exit-based behavior when the field is absent. An expected rejection can pass with a positive exit code. A launch error, signal, timeout or preflight rejection never satisfies `nonzero`. If the worker clipped a required stream before evaluation, mark the assertion inconclusive. A known mismatch still fails. Never run extra embedded code or let expectations grant execution privileges.

## Feedback and recovery

For turn eight, the agent could have received the following.

```text
Expectation failed
Exit expected nonzero, observed 0
stdout expected empty, observed 3 bytes
```

- Preserve the actual status, worker error and stream counts alongside each predicate result. Distinguish an unasserted observation, a passed assertion, a failed assertion and an inconclusive check.
- Feed the combined outcome to recovery and adaptive batching. A zero exit with failed assertions must not count as verified. An expected nonzero exit should not trigger generic command-failure advice. Preserve raw status in both cases.
- Identify a check by the command, input and predicates. Rerunning without expectations or weakening a predicate does not turn a previous failure green. Mark it superseded or stale as appropriate and keep its history.
- Attach one brief completion reminder only for a live unresolved assertion or stale required verification. Do not block delivery solely because an exploratory command lacked an expectation. Let the agent explicitly report a blocker.
- Show a short result beside the existing command row. Keep literal assertions, commands and outputs private. Public telemetry can count declared, passed, failed and inconclusive assertions.
- Keep optional schema overhead measurable. Use a compact capability description only on supported tools. A targeted example after an ambiguous manual probe is cheaper than a permanent tutorial. Measure serialized schema tokens as well as prompt tokens.

## Independent evidence and stability

Label the source of each check. Build tools, authored tests, manual assertions and public acceptance examples establish different facts. Private grading happens after the session. Never surface private expectations to the model.

Offer a project-configured stability gate for suites affected by randomness. Repeat the same test command on independent copies of the same snapshot, initially three runs if budget allows. Compare test identity and pass/fail status, ignoring incidental log text and timings. Report inconsistent outcomes, distinguish worker failures and disclose incomplete repetitions. A passing sample is limited evidence. In this recording the authored alphabet assertions accepted only letters A through P, so a valid password could fail a test. See [gate scheduling](IDEA_DAG_01.md).

Defer character counts, JSON assertions and file predicates until encoding, capture and disposable filesystem semantics are defined.

## Tests and rollout

Cover legacy calls, expected rejection, missing executables, timeouts, signal termination, invalid nested arguments, Unicode, empty streams, CRLF, clipped streams, redirected commands, replay redaction and revisions. A mismatched call must not execute twice. A matching assertion must not clear a separate gate's failure. Compare opt-in usage, missed contradictions, false positives, retries, token cost and held-out score against the existing tool.
