# Fifteen low-token harness improvements

December 2026. [Implementation results and independent replay](../../bench/results/public-checks.md) · [Benchmark instructions](../../bench/office/web/README.md)

The first implementation covers all fifteen areas. Browser revision selection needs individual public verdicts, available for example-based applets and office sites. Free-form page previews only establish load health. The extra behavioral checks are explicitly authored for the ten experimental sites. The ordered replay stops early on a repeated failed interaction, then continues the full journey when the failure clears. HTTP diagnostics use available test assertion output. They cannot recover response fields the test client never reports. The Docker analyzers run on failed template tests, with no automatic edits.

Run `node containers/smoke-diagnostics.js` with rebuilt managed images to exercise the linters and SQLite in isolation. Pester starts before the other diagnostic jobs to avoid contention during its cold import. The original design and evidence follow.

## Where the evidence points

In the [four-fork comparison](../../bench/results/forks-web.md), 43 of 60 graded attempts passed the public checks. Only 27 passed all nine checks. That leaves 16 sites where the harness declared success earlier than a user would have liked. These are repeated runs on ten sites. They establish a gap in coverage, not the causes of those failures.

Nine of 20 whole-file attempts stopped on formatting. In an offline diagnostic I isolated the text from the first exact filename to the last closing fence of each final reply, then used the existing parser. Six contained all three files. I ran those six candidates in the browser sandbox. Five tied the saved version on both public and final scores. The time log dropped from 4 to 3 on both. The other three replies were ambiguous or incomplete and excluded. No originals were replaced. This experiment only measures the last reply, not the time an earlier recovery might save.

## Budget and boundaries

Keep the initial request and tool schemas identical. Compute decisions locally. Replace existing failure text with the highest priority diagnostic only when it fits the original budget. Otherwise keep the existing response. Store detail in the recording. Measure actual billed input and output per completed attempt, including repeated history and failed calls. Extra sandbox work has a CPU and time cost. Use existing deadlines, cancel stale work and measure wall time. No extra model calls or extra turns.

Keep all checks inside the existing sandbox. Use public requirements, examples and user-owned checks only. Private cases and scores are for evaluation after the run. Never silently change app logic, tests or requirements. Keep the current stop-on-pass behavior. Diagnostics need an existing failure or a reproducible violation of an explicit requirement.

## Pair 1 · Route failures to the right check

1. **Keep the best partially working browser revision.** Extend the checked-revision idea in [Workflow](../../src/spud/workflow.js) to individual public checks in applets. When a run exhausts its budget, prefer an earlier revision only if it passes a strict superset of the latest passing checks under the same spec. Recheck before selection. Keep both revisions. Leave ties and trade-offs alone.
2. **Retest the failing step first.** In a fresh sandbox replay all prerequisites through the last failed public action. If it still fails, return that error. Once fixed, run the entire public suite before accepting. Start with ordered browser journeys. Measure sandbox time saved and parity with full verification.
3. **Stage complete files found inside commentary.** On a strict parse failure, accept only an unambiguous complete set with exact filenames and closed fences. Reject extra blocks, placeholders and ambiguous instructions. Check the candidate separately. Promote only a strict public improvement. Otherwise preserve the saved files and use the candidate failure in place of the format reminder. Start in observation mode given the replay results.
4. **Break cycles by failure cause.** Existing helpers recognize repeated text, calls and snapshots. Track the same public action, failing condition and implicated source across different edits. After two unsuccessful fixes, switch to a different local check, such as DOM inspection after a clean syntax check. Allow one switch per cause. Do not restart the agent.

## Pair 2 · Find browser behavior failures

5. **Check public invariants before declaring success.** For an explicit requirement such as Reset restores the initial state, run the same public operation, reset, and compare specified fields with their initial values. Use only declared invariants. Never assume every operation is idempotent. Record a separate benchmark condition if public acceptance changes.
6. **Locate the first broken interaction.** Compare visible state before and after each action in a failing public sequence. Report the earliest proven mismatch, such as a field that did not retain the value entered. If intermediate expectations are unknown, report observations without guessing which step is wrong. Reuse the existing browser pass.
7. **Check DOM references against the live page.** On a missing control or null reference, match literal lookup sites in the existing JS syntax tree against the DOM at the failure. Identify duplicate IDs and selectors matching zero elements. Ignore computed selectors and avoid claiming a dynamically created control never exists. Output one source location.
8. **Diagnose blocked clicks with browser hit testing.** When a real click times out, inspect the target, disabled state, bounding box, computed styles and topmost element at the click point. Replace the generic visibility warning with an observed cause. Account for child elements and scrolling. Never force the click to pass.

## Pair 3 · Extend diagnostics beyond JavaScript

9. **Python applets and Docker Python.** Start with the existing compiler and map exceptions to the first relevant user source line. In Docker evaluate a small Ruff allowlist for undefined names and unbound locals on failures. Keep Pyodide lightweight with its built-in AST and traceback facilities. Check the required callable and JSON boundary. Avoid loading a second interpreter.
10. **WebAssembly.** WABT already validates WAT. Check the exported main function, parameter and result types and unsupported imports against the applet contract before instantiation. Distinguish a missing export from a runtime trap. Use WABT or an existing module reader, never parse WAT with regex.
11. **SQLite.** Prepare the report against the actual schema in the disposable database before comparing rows. On failure distinguish missing columns, ambiguous references, wrong column counts and the first cell mismatch. Respect the contract’s ordering and null semantics. Retain the existing SQL restrictions.
12. **Bash.** Run a pinned ShellCheck inside the sandbox on relevant failures after bash -n succeeds. Start with wrong variable expansion and broken conditional expressions. Limit to one finding on a touched line. Ignore style, external config and autofixes.
13. **PowerShell.** Follow parsing with selected PSScriptAnalyzer rules for assignment in conditions and unintended automatic-variable assignment. On a Pester failure distinguish pipeline output from diagnostic streams. Avoid formatting rules or importing project modules for analysis.
14. **Ruby and Sinatra.** Use a small pinned RuboCop correctness subset after ruby -c, initially duplicate hash keys and unreachable code. Disable project configuration, plugins and autocorrection. Measure cold-start cost before shipping.
15. **HTTP contracts across Flask, Hono and Sinatra.** Normalize failed requests through the existing test clients. Distinguish a route miss, method mismatch, exception, wrong content type and first wrong JSON field. Report only the earliest proven difference. No live server, external network or extra model tool.

## Delivery and decision points

Each pair has two sprints. First build replay fixtures and observe decisions. Then enable only the checks that prove useful and handle surprises. Begin each pair with one passing example, one real failure shape and one misleading near miss per feature. Keep private recordings local and commit only fictional fixtures.

| Pair | First sprint | Second sprint |
|---|---|---|
| 1 | Capture per-check outcomes and replay failed edits | Enable safe selection and routing, audit false recoveries |
| 2 | Record browser observations and test explicit invariants | Replace generic errors and measure false alarms |
| 3 | Add Python, WAT and SQLite fixtures and adapters | Verify offline availability, startup cost and sandbox isolation |
| 4 | Test shell, Ruby and HTTP diagnostics in existing images | Pin useful tools, drop noisy rules, measure image and runtime costs |

Start with **1, 6 and 4** on recorded failures. Test **5** separately because it changes the evidence available to the agent. A diagnostics-only run must keep the grader, public examples and acceptance rules identical. Measure trigger count, first subsequent successful repair, regressions, perfect sites, points, tokens and elapsed time. Count provider interruptions separately. A feature that never fires needs a focused fixture before a larger benchmark.

For a later paid run, retain calibrated per-model settings and matched model/task pairs. Compare the selected changes together against today's harness. Include fresh sites outside the ten used for diagnosis. Report targeted failures separately from a representative sample. Request time and cost limits before starting.
