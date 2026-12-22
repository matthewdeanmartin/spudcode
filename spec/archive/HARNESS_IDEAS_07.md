# 07 — Repeated tool requests and misleading execution failures

Status — Implemented except for optional citation review. Investigations default to eight distinct read operations per reply, configurable through `Session.readLimit` at construction. Sandbox `run` accepts `argv`, `stdin` and temporary `fixtures`. For example, `{"path":"main.py","argv":["input.txt"],"fixtures":{"input.txt":"hello"}}` runs against a disposable copy. No grader changes or new model runs.

## Session A — 109 requests in one reply

[Ministral 3B, parcel investigation, 4/9](https://spudcode.local/#/viewer/bench/batch-946936b3b278dded9b746889) had the highest recorded tool count among the 285 scored archive entries below 9 at review time. Published and analytics records had no higher count. This is a ranking by recorded calls. A skipped request does not count as an execution.

| Reply | Requested | Executed | Skipped | Observed behavior |
| --- | ---: | ---: | ---: | --- |
| 1 | 1 | 1 | 0 | Listed project files. |
| 2 | 17 | 17 | 0 | Read four source files and ran 13 searches. |
| 3 | 1 | 1 | 0 | Found the free-delivery comment. |
| 4 | 109 | 15 | 94 | First search returned the relevant comparison. Eleven of the 15 searches found nothing. |
| 5 | 0 | 0 | 0 | Submitted all nine answers with tools closed. |

The 109 requests reduce to 32 distinct name and parsed-argument combinations after sorting object keys. One exact read of the six-line rates file appeared 23 times in the request list. The model had read that file on turn two. The executor did not perform 23 rereads. The existing investigation guard closed the batch and returned 94 skipped results.

Reply four cost 2,216 of 2,711 output tokens. The next input grew from 1,655 tokens to 4,336. Instructions delivered as results inside this batch could only affect the next reply. Filtering calls after generation saves work but cannot recover the tokens already generated.

### Why the score was low

All five incorrect answers pointed into files already read by turn two.

| Requested evidence | Submitted | Correct |
| --- | --- | --- |
| Entry call | counter.py line 11, the guard | line 12, the call |
| Direct calls to quote | An import and the definition | parcels.py lines 6 and 9 |
| Default fee | defaults.py line 2, the limit | line 3 |
| Unused option | defaults.py line 7, closing brace | line 6, badge |
| Too-heavy condition | parcels.py line 5, the raise | line 4, the condition |

Four of the five misses were off by one. Range validation correctly accepted those existing lines. The model identified badge in its prose while citing a brace. More search results alone would not resolve this failure.

### Proposed response

1. **Count requests separately.** Record requested, distinct, executed, reused, rejected and skipped calls per reply. Keep the skip reason. One compact batch summary should show all counts and retain individual errors inline.
2. **Reuse equivalent reads.** Restrict to deterministic list, read and search operations against one immutable project revision. Validate and normalize first. Include range, raw mode, context and effective arguments in the key. Never deduplicate shell commands, tests, writes or operations whose inputs may change. Return a short reference to the first result for each duplicate call ID. Preserve one tool response per ID and retain the original evidence in the trace.
3. **Bound low-yield batches.** Trial a configurable ceiling on distinct investigation reads per reply. Apply after validation and reuse. Preserve the existing global budget and allow a later targeted query when resources remain. Do not charge a model repeatedly for missing the same feedback within a single generated reply. Prefer short skip codes plus one summary. Where the provider can constrain parallel requests, evaluate that separately from dispatcher limits.
4. **Help verify citations.** Before final delivery, optionally echo the exact source line for suspicious citations, for example a blank line or lone closing brace. Use only the saved project and submitted references. Limit to one revision opportunity, a few lines and the existing turn budget. No answer key, auto-correction or assumed semantic understanding. Measure this intervention separately in evidence benchmarks.

Regression fixture — replay the observed request distribution. Assert one response per ID, no repeated physical reads for identical valid calls, stable evidence across reuse, proper invalidation on edits and no hidden answers in prompts. Test a large legitimate batch of distinct reads as a false-positive control.

## Session B — Nova Micro, CLI reader, 0/9

[Amazon Nova Micro, reader](https://spudcode.local/#/viewer/bench/batch-de7ba9e2982749fce5615f48) was the busiest of four archived Nova Micro sessions. It used 24 turns and 27 executed calls, including 14 writes, 6 test runs, 4 Bash commands, 2 reads and one direct run. Nine writes changed saved files. Two additional writes were skipped. It exhausted the turn budget after about 73 seconds.

### What went wrong

- **Turn 1.** Nova requested all three files together using `./main.py`, `./app.py` and `./tests/test_cli.py`. The harness saved the entry point, checked it against the old implementation, saw an import error and skipped both remaining writes. The current starter grouping in `Workflow.starterBatch` compares raw paths. Dispatch in `prepare` removes the leading dot and slash when repair is enabled. The same path can therefore have different identities during scheduling and execution.
- **Turns 2–8.** The remaining files were saved. The implementation defined an empty function named reader and separate module-level helpers. The entry point imported that function and tried to call methods on it. The tests also wrote a fixture in the tests directory but passed a working-directory-relative filename. One test required an error for a page past EOF, contrary to the requested empty success.
- **Turns 9–16.** A direct run reported a missing app module even though the worker listed app.py. The current runner launches Python in isolated mode. This is consistent with the observation. The direct run also received command-line arguments as stdin. Nova changed the import and then reverted it. Test results showed exit 1 with no useful stderr. The submitted program caught every Exception and exited silently.
- **Turns 17–21.** Direct execution of ./main.py failed with permission denied. A malformed chmod failed, a corrected chmod succeeded in a disposable copy, and the next direct launch failed identically. The named sample file was absent from the saved snapshot. A repeated-input reminder did not address either constraint.
- **Turns 22–24.** Nova finally read both saved modules and rewrote app.py. The broken interface survived. The final code would still attempt attribute access on a function. This explains why even a valid basic invocation fails. The v2 grader requires positive controls for several rejection cases, so an always-failing CLI cannot earn those points.

### Proposed response

1. **Share prepared calls.** Have scheduling and dispatch operate on the same validated canonical arguments. Keep raw arguments for private replay. Respect strict mode. If a path is malformed, ambiguous, repeated, outside the project or disallowed by the current phase, preserve the normal rejection. Group only a complete required set. This affects check timing and grants no editing privileges.
2. **Provide a project-aware CLI probe.** Let an adapter declare an entry point, argument vector, stdin, working directory and ephemeral fixture map. Keep argv and stdin distinct and preserve sandbox limits. Test that the direct-run adapter and public checks agree on sibling imports and entry-point behavior. Prefer an already configured public example over recreating its fixtures manually.
3. **Describe the actual obstacle once.** If a saved script fails to launch with exit 126 and a permission diagnostic, tell the agent how to invoke it through the configured runtime. If a later call retried after chmod, explain that permissions were changed in another copy. Check fixture availability when a structured request declares its input paths. Avoid guessing paths by parsing arbitrary shell strings.
4. **Prioritize a failing positive example.** When verified valid input repeatedly exits nonzero with empty streams, summarize the observed status and suggest exposing the underlying exception in a disposable diagnostic run. Do not alter the submitted program or require production traceback output. Use an optional stack-specific type check if the project supplies one. A linter cannot guarantee that the CLI behavior is correct.
5. **Preserve useful diagnostics.** Keep the original exception, failing assertion or empty-stream fact separately from generic coaching. The reminder on turn 17 was cut off after its introductory advice. Summarize the cause first, and suppress an identical reminder until new evidence appears.

Regression fixture — compare canonical and dot-prefixed starter batches, mixed slash forms, strict mode, invalid fields and duplicate targets. Exercise a sibling import, argv with spaces, missing fixture, valid early EOF and a permission change across two isolated invocations. Compare time to the first meaningful execution and the number of repeated failing launches.

## Suggested order and budget

Fix path identity and redundant read handling first. Both can reduce wasted work without new standing instructions. Then test error-specific recovery and the optional CLI probe. Evaluate citation review as its own experimental treatment. Track tool and token savings separately from answer accuracy. These two traces demonstrate failure modes, not the score improvement any intervention would deliver.
