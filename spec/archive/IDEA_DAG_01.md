# Quality gates as a dependency graph

Status — Design proposal for the harness. The project defines available checks. A strategy decides when to run them and which outcomes permit delivery.

## Interface

Add one read-only discovery action, `quality_gates({})`, or an equivalent list operation on the existing gate tool. It reports only the current project's configured checks, status, freshness, blockers and any mandatory checks still outstanding. It never launches work. Keep `run_gate` for a named target and `run_tests` for its existing project-level behavior. Offer lint and type checking only when a configured adapter can perform them.

Example after changing a test file in a project with separate application and test syntax checks

```text
layout           pass
source_syntax    pass
test_syntax      fail       tests/test_cli.py line 16
lint             stale      optional
types            unavailable
tests            blocked    test_syntax
examples         fail       example 1, output line 1
stability        blocked    tests
```

Keep discovery compact. Mention a relevant target on failure. Never place the whole graph, tool manuals or logs in every model request.

## Example dependency graph

```mermaid
flowchart TD
  Layout --> SourceSyntax
  Layout --> TestSyntax
  SourceSyntax --> Lint
  SourceSyntax --> Types
  SourceSyntax --> Examples
  SourceSyntax --> Tests
  TestSyntax --> Tests
  Tests --> Stability
  Tests --> Delivery
  Examples --> Delivery
  Lint -. when required .-> Delivery
  Types -. when required .-> Delivery
  Stability -. when required .-> Delivery
```

Only declared dependencies block a node. A test syntax error leaves a runnable public example available. If public examples require test fixtures, declare that dependency. Separate implementation checks from checks of model-authored tests. Private grader nodes are never part of this graph.

## Contract and execution

Each node declares a stable ID, adapter capability, prerequisites, input set, trigger policy, required status, timeout and diagnostic budget. The adapter owns the command and parsing. The agent selects offered IDs. Never execute arbitrary commands from model-supplied graph data.

1. Resolve capabilities at project load. Reject duplicate IDs, cycles, unknown prerequisites and incompatible phase rules. A missing mandatory capability is a configuration blocker. Optional unavailable checks are visible and skipped.
2. Freeze the saved snapshot for a run. Compute the requested target's prerequisite closure and execute in topological order. Share duplicate in-flight work. Run independent nodes concurrently only within worker limits and isolated snapshots. Default to sequential execution.
3. Track pending, running, passed, failed, blocked, unavailable, stale, cancelled and inconclusive states. A blocked check names its upstream cause. A timeout or worker error carries a distinct reason. Keep independent branches running when safe.
4. Key evidence by gate, adapter version, toolchain or image, configuration, declared inputs and prerequisite fingerprints. Use the full project hash if dependencies are uncertain. Invalidate affected descendants on change. A late result for an old revision cannot verify a newer revision. Restore matching evidence on rollback only when keys still agree.
5. Reuse deterministic passes on unchanged inputs. A requested fresh run or stability repetition bypasses the cache. Cancel pending work on stop or exhausted budget. Never count missing evidence as a pass.
6. For delivery, require fresh success for every mandatory node. Retain partial work and explain blockers at the budget limit. Advisory failures remain visible. The graph never infers that untested requirements were satisfied.

## Strategy examples

| Strategy | Trigger | Policy |
| --- | --- | --- |
| Interactive | Explicit request | Run a named gate and missing prerequisites. |
| Guided | Complete initial edit batch, periodic edits, completion | Check the cheapest applicable gate first. Run configured lint after a bounded number of relevant edits and at delivery if required. |
| TDD | Test edit, implementation edit, refactor | Preserve the existing red/green workflow. A red phase requires a relevant failing assertion. Collection, syntax and environment errors do not satisfy it. |
| Stability | Explicit request or project policy | Repeat isolated test runs against the same snapshot with fresh processes. Report inconsistent test identities and outcomes. |

Keep the workflow state machine responsible for phases and edit permissions. A gate graph schedules evidence collection inside a phase. For example, proof of red belongs to the prior implementation revision. It does not turn the current green revision into a failure.

## Integration and evaluation

- Wrap the existing project contract checks in `src/spud/tools.js` and `src/spud/workflow.js` first. Keep current callers working. Separate the independent public probe from aggregate checks where supported.
- Emit gate ID, trigger, duration, result, revision identity, evidence source, cache decision and blocker IDs to private replay. Publish only permitted labels and counts. Render a compact table with failures and blocked causes visible, using one Compact / Show all control for long histories.
- Keep the first release opt-in. Compare worker calls, elapsed time, instruction tokens, actionable diagnostics and defects caught before delivery. Report any extra checks when comparing benchmark modes.
- Test graph validation, diamond dependency reuse, stale in-flight results, failure isolation, missing capabilities, cancellation, TDD red and green transitions, stability cache bypass, rollback, and a complete multi-file replacement that temporarily breaks imports.

Related proposals cover [independent public checks](HARNESS_IDEAS_05.md), [execution expectations](HARNESS_IDEAS_06.md) and [batch scheduling](HARNESS_IDEAS_07.md).
