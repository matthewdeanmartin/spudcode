# 05 — Independent checks and small output comparisons

Status — Implemented on demand. Use `run_gate` with `{"gate":"examples"}` where a public probe is available. Set `SPUD_OUTPUT_DIFF=1` for bounded public comparisons. First mismatch remains the default. The [quality gate DAG](IDEA_DAG_01.md) remains a proposal.

## Why this matters

In the [Bonsai dating run](https://spudcode.local/#/viewer/bench/batch-423b883e0166a96366c2e33b), a syntax error in the agent's test file prevented normal tests from running. The existing independent public probe correctly reported the first differing line twice. The model still edited tests while the game omitted individual scores and printed the best score twice. On turn 23 it reproduced that result manually. Its final patch preserved both defects.

## Preserve separate evidence

- Expose an optional `run_gate` target named `examples` when the project has an independent public probe. Reuse the adapter behind `Workflow.probeTests`. Check its actual prerequisites, including the entry point. A broken test file should block only checks that need that file.
- Keep the latest result per gate and relevant input revision. After two test-only edits with an outstanding implementation failure, give one short reminder naming the failed example and unchanged implementation. Suppress it until the evidence changes. Recheck if the adapter cannot establish that the relevant inputs are unchanged.
- Keep the full diagnostic in the private trace. Label the evidence as public examples or authored tests wherever a pass is reported. A later syntax pass cannot clear a failed behavior check.
- Offer the applicable gate in the failure message. Avoid adding descriptions of every possible gate to the initial prompt.

## Experiment with output presentation

Keep first-mismatch feedback as the baseline. In a separate experimental mode, show a line comparison only for small public outputs, with a combined cap of 12 lines and 512 UTF-8 bytes. Larger, clipped or binary results keep the bounded first mismatch and counts where available. Preserve whitespace, repeated lines, empty lines and the verifier's newline policy. Never use hidden fixtures.

For the dating example, minus denotes an expected line that was missing and plus denotes an extra observed line.

```diff
-0.693
-1.099
-1.386
 BEST 1.386
+BEST 1.386
```

The comparison changes the reasoning required of the model. Label the feedback mode in the benchmark metadata and report results separately. Hold task, public inputs, budgets, models and scoring fixed. Compare recovery on the next edit, retries, input tokens and final behavior. Decide whether to enable it only after reviewing that tradeoff.

## Acceptance criteria

A test syntax error and an independent output mismatch can coexist. Editing only the tests does not erase the output mismatch. Fixing the game does not mark the tests green. Replaying the same failure does not accumulate reminders. A project with no public examples advertises no example gate.
