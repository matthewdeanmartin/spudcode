# Idea: evaluate skill length and distillation in SpudCode

**Status** — Proposal for a future contributor. No experiment, distillation service, scoring change or model run is part of the documentation release.

## Question

For a given model, task family and fixed budget, does procedural guidance improve the probability of a correct submission enough to justify its context and execution costs? Can a shorter version preserve the benefit of a longer skill? Allow the answer to vary by model, including models below 8B parameters.

## Start from the current system

Inspect `src/spud/skills.js`, `src/spud/tools.js`, the session's recorded input events and `skills/spud-*/SKILL.md`. Separate template teaching, explicit skill calls and project instructions. Identify every path that adds equivalent advice before constructing a control. Check the historical Skills and Neutral cohorts for differences in harness build and task definition. Historical differences alone cannot establish causation.

## Design a first study

1. Choose a small set of independently gradable tasks that exercise one skill. Include a task for which that skill should be irrelevant. Freeze public instructions, starter snapshot, private evaluator and failure policy. Keep evaluation cases out of the skill authoring context.
2. Prepare matched variants from one reviewed procedure. Start with no added guidance, the full source, a human-written compact version and a micro version. Keep the underlying recommendation constant. Give each variant an immutable ID, source hash and review history. Measure body bytes and actual tokens with the model's chat template.
3. Test unconditional delivery separately from on-demand retrieval. In the first experiment keep tool descriptions and menu size identical. In a retrieval experiment record whether the guide was requested, when, its actual rendered body and the cost of the call. Count eligible trials even if retrieval never happens.
4. Within each task and model, hold the harness commit, weights, quantization, prompt format, context limit, sampling, tool menu, runtime, checks and time/turn/tool budgets fixed. Randomize or counterbalance condition order. Start each attempt from an independent project and fresh conversation. Record cache state, warm-up policy, hardware and seeds when supported.
5. Predeclare repetitions, resource caps, timeout treatment and what would count as a meaningful improvement. Pilot the instrumentation with scripted fixtures before any model spend. Model runs, provider uploads and paid inference need a separately authorized scope.

## Possible later extension: distillation

Give a stronger model the public procedure and the intended tool contract. Ask for smaller candidate guides that preserve preconditions, essential steps, verification and stop conditions. Record the distiller version, prompt, token usage and cost. Review candidates for stale tool names, invented permissions, hidden answers and loss of important qualifications. Freeze candidates before evaluating them on held-out tasks. Compare with human-written guides and a simple length-matched control. Keep original files intact.

## Evidence and reporting

Use fully correct attempts divided by eligible attempts as the primary result. Show denominators and uncertainty by task and model. For paired trials report paired differences. Also report partial pass rates, invalid calls, repeated errors, first correct edit when observable, verification, elapsed time, input and output tokens, skill retrievals, retries and total cost per accepted solution. Mark cost per success undefined when there are no successes.

Distinguish model failures from infrastructure faults, truncation and unsupported tool menus. Preserve attempted conditions and exclusions. Keep raw recordings private. Publish only reviewed aggregates and synthetic examples. Include distillation cost separately and show any break-even calculation with its assumptions.

## Implementation boundaries for the next bot

- Review existing runner, grader, metrics and recording schemas before proposing a new command. Prefer an opt-in study with immutable artifacts and backward-compatible readers.
- Test condition isolation, no-skill controls, deterministic variant selection, missing usage data, retries, zero successes, redaction and replay of older records.
- Verify that ordinary sessions, skill discovery and benchmark defaults do not change when the study is disabled.
- Deliver a reproducible protocol and a reviewed decision about which guidance to keep. Do not automatically replace shipping skills based on a single result.
