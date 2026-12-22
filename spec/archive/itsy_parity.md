# Itsy ideas for helping small models finish tasks

**Start with failed patches.** Spudcode knows both strings when an edit misses. Show the model where they diverge while it still has the proposed change in context. This costs no extra inference, affects only failed edits and has a clear test. Does the model repair the file and pass the task within its original budget?

This review compares Itsy `5322136` with the Spudcode working tree based on `abe49e8`, including in-progress browser repair and whole-file work. It follows the active [Spudcode session](../../src/spud/session.js). Itsy paths below are relative to `crates/itsy/src/`. The priorities are hypotheses for sub-8B models. No uplift has been measured here.

| Order | Where the model loses the task | Help to try | Leading indicator |
| --- | --- | --- | --- |
| 1 | It keeps guessing the same stale text | Show the first mismatch and a small exact read | Successful edit within two more replies |
| 2 | It announces the next action and exits | Give one opportunity to act on an unfinished request | Plan-only exits followed by a useful action |
| 3 | It alternates between the same probes | Summarize the cycle and offer a different action | New evidence or a changed file before fallback |
| 4 | It rereads a file until the failure falls out of context | Keep the current failure and reduce redundant reads | Fewer input tokens per solved task |
| 5 | It knows what to do but keeps using a tool incorrectly | Select one relevant example from the live tools | Valid, useful invocation on the next reply |

## 1. Give a rejected edit a precise repair target

Itsy's `executor.rs` has two useful pieces in `diagnose_patch_mismatch` and `mismatch_window`. It scores candidate line windows using exact, trimmed and partial agreement, then centers a short excerpt on the first differing character. Its tests cover a mismatch at column 193 and an immediate reread after rejection.

Spudcode's [replaceOnce](../../src/tools/edit.js) already rejects missing and non-unique anchors. [Project.patch](../../src/spud/project.js) still has the current file, while [edit recommendations](../../src/spud/edits.js) offer another editing method. Give the model evidence before asking it to switch methods.

For example, a rejected change to the second line of a function could return this tool result.

```text
old_str not found. No file changed.
Likely match in totals.py at line 18, first difference at line 19, column 17.
File     "    return price * count"
Request  "    return price* count"
Read the exact text with read_file({"path":"totals.py","start":18,"end":19,"raw":true}).
```

- Keep the exact, unique replacement rule. Use similarity only to explain a miss. Keep the existing error prefix for [issue classification](../../src/spud/tool-metrics.js).
- Bound the comparison work and output. Require a distinctive matching line or fragment. On a tie, give up to three candidate line numbers. With no useful anchor, suggest a literal search. For repeated exact matches, suggest extending the anchor to include a differing neighbor.
- Compute one-based positions on the original text. Escape whitespace and controls for display. Treat excerpts as untrusted file data, omit sensitive excerpts and keep them out of public metrics. Never feed a display excerpt directly into an edit.
- Replace the generic first recommendation when this diagnostic is available. Keep the alternate edit tool and escalation on subsequent misses. Let the suggested raw read through even if an earlier read looked identical.

Test CRLF, indentation, Unicode before the difference, a long minified line, overlapping matches, unrelated text and a successful retry that preserves neighboring code. Every rejection must leave the revision unchanged.

## 2. Catch a promise mistaken for a final answer

Itsy's `runtime/agent_loop.rs::looks_like_unfinished_intent` and the no-tool branch in `bin/itsy.rs` distinguish a short announcement such as “Now I'll update the parser” from a completed answer. Itsy allows up to two retries on action tasks.

Spudcode already checks pending expectations, missing files, failed runs and contract gates. The gap is easiest to see on a continuation. The required file exists, the model reads it, says “I'll add the empty-input case now” and stops. An unchanged starter can still pass a smoke check. The model named no tool, so a tool invocation hint alone misses this case.

In [Session](../../src/spud/session.js), try one redirect when all of the following hold.

- The request clearly asks for a change, the response contains only a short next-step announcement and there has been no saved change for this request.
- No stronger correction is pending and a model turn remains. Use the existing retry budget. If [Workflow.check](../../src/spud/workflow.js) would finalize delivery, decide before that transition. Preserve the normal check on the next finish attempt.
- Exclude investigation, questions, requests for a plan, explicit blockers, completed summaries and whole-file replies. When intent is uncertain, leave the answer alone.

Example feedback is “No change has been saved for this request. Make the announced edit now or explain what prevents it.” If the promise repeats, report that no edit was made. Never require a gratuitous edit to an already-correct project. Test a passing unchanged starter alongside a valid explanation that the requested behavior already exists.

## 3. Break a repeating sequence before handing off

Itsy's `TurnState::note_response_and_detect_cycle` recognizes two consecutive copies of sequences of length two through four. `record_bash_outcome` also catches near-identical commands with identical output. The recovery path in `bin/itsy.rs` removes redundant trailing exchanges so the next prediction sees less of the pattern it just repeated.

Spudcode's [QualityMonitor](../../src/governor/quality_monitor.js) catches consecutive duplicates, [ReadBatch](../../src/spud/batch.js) shares reads within a reply, and [Recovery.observe](../../src/spud/recovery.js) counts identical argument/result pairs even across intervening calls. Today A B A B can already generate two generic redirects, then the third A can stall the session. The opportunity is to spend the remaining attempt better.

1. At the end of a complete reply, retain up to eight bounded signatures of executed calls and outcomes. Use validated arguments, stable key order, effective defaults, success status and normalized output fingerprints. Ignore skipped calls and cached duplicates. Clear the window on a real mutation.
2. Start with deterministic probes only. When two identical sequences repeat on the same revision, replace the generic repeat advice with one concrete next step drawn from the last unresolved failure. For example, “Reading main.py and searching for parse returned the same evidence twice. The failing check points to test_input.py line 24. Read that range before editing.” Only name locations supported by evidence.
3. Keep the current stall limit and fallback path. Preserve the failure and attempted approaches in the [handoff](../../src/spud/recovery.js). Never drop half a tool batch or change the recorded execution history.

Test A B A B, three- and four-step cycles, changed output, an intervening edit, and useful pagination. Defer shell similarity to a separate experiment. Different numeric inputs may be deliberate boundary tests. Never suppress execution or reuse a shell result on command similarity alone.

## 4. Keep the failure visible during long repairs

Itsy's `executor.rs` and `session/file_state.rs` can return an unchanged notice or a diff on a repeat read. Large unrestricted reads get a numbered head and tail. Separately, `session/compaction.rs::mid_turn_evict_with_tokens` uses estimated and observed prompt size and protects recent tool exchanges.

Spudcode's [explorer](../../src/spud/explore.js) provides numbered ranges, raw text and a continuation offset. Session limits prior conversation history, but calls and results accumulate during the current task. Try the following in separate trials.

**Reduce repeat reads first.** For an unrestricted numbered read, retain a per-turn record of what the model actually saw. If the full prior text remains visible, return an unchanged notice with a range-read example, or a small numbered diff when cheaper. For an oversized first read, reserve some of the existing limit for the tail and identify the omitted range. Preserve explicit ranges and raw reads. A clipped preview is never a complete baseline.

**Then test context compaction.** Before inference, reserve space for the response and tool schemas. When the prompt approaches the configured context limit, replace old complete exchanges with a short factual summary. Keep the original request, changed paths, current revision, latest unresolved diagnostic, outstanding expectations and recent complete call/result groups. Label earlier passes as stale after edits. Keep the system prefix stable and the execution record intact.

Invalidate read shortcuts after a missed patch, eviction of the source text, restore, resume or model handoff. A model told “unchanged” after losing the original text cannot reconstruct an exact anchor. Test this sequence explicitly, plus a multi-call reply and an error near the end of a long file.

## 5. Pick one tool example at the point of failure

Itsy's `runtime/tool_guidance.rs::select_tool_skill_cards` ranks errors above recency and caps the selection at three. `model/prompts.rs` adds the selected guidance to the model input. Spudcode already has [argument feedback](../../src/spud/feedback.js), [command advice](../../src/spud/guidance.js) and dynamically offered edit and debug tools.

Try the ranking rule with a single example. Prefer the latest unresolved validation error, then the failed operation, then a relevant recent tool. Render only from the schemas offered on this inference. For an invalid range, show a valid inclusive range on the actual file. Suppress the example after success or when a more specific repair hint already covers it. Test that investigation never suggests a write, absent tools never appear and hints-off behavior stays unchanged.

## What to leave in Spudcode

- Keep template checks, independent probes and best-revision restoration. Itsy's native runner discovery solves a different problem in arbitrary repositories. A known template contract gives a smaller model a reliable target. Keep smoke checks distinct from verified behavior.
- Keep the current browser syntax, lint and public-check feedback. Measure those paths separately. Whole-file mode offers no tool schemas, so tool-call interventions cannot explain improvements there.
- Defer extra planner or critic calls, temperature changes and broad tool routing. Each changes cost or model behavior and makes the effect of a targeted correction harder to isolate.

## How to decide what ships

Use the [existing benchmark runners](../../bench/README.md) and the earlier notes on [repeat failures](HARNESS_IDEAS_01.md), [invocation repair](HARNESS_IDEAS_03.md) and [no-tool replies](HARNESS_IDEAS_04.md). Itsy has examples of offline replay in `crates/itsy/tests/tier0_trace_replay.rs` and paired live trials in `docs/benchmarks.md`.

1. Replay scripted conversations with each intervention on and off. Assert the trigger, exact next input, preserved tool IDs, unchanged budgets and no intervention on the negative controls. Replay can validate a decision but cannot tell us how the model would respond.
2. Pair live runs by task, starting files, model, provider, sampling settings, seed where supported, tools and budgets. Change one feature at a time. Include fresh projects and continuations, under-4B and 4–8B models, and tasks where the helper should stay silent.
3. Score the delivered revision with independent task checks. Report paired wins, losses and ties across **all** tasks, then show triggered cases separately. Count stalls, fallback use, false redirects, input tokens, elapsed time and turns to the first passing revision. Keep task content and excerpts out of aggregate telemetry.
4. Promote a helper only when more tasks finish correctly within budget, or equivalent completion costs less without introducing correctness regressions. Review lost tasks individually. A model that retries more often or produces more valid calls may still solve fewer tasks.
