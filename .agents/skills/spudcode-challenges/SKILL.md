---
name: spudcode-challenges
description: Use when contributing a built-in benchmark challenge, grader, recording format or result view to SpudCode. For an end-user evaluation use the operator skill.
---

# Change a built-in challenge

Write a short decision question and a versioned contract. Identify input shape, valid range, output type, units, rounding and invalid cases. Make a good submission and a plausible wrong one before modifying the runner.

1. Trace an existing challenge through `ui/bench.js`, `src/spud/benchmarks.js` and `bench/spud.js`. For browser tasks inspect `ui/applets.js` and `bench/applet-browser.js`. Keep prompt, starter and public examples synchronized.
2. Keep hidden evaluation material out of the working files, model messages, shared skills, public site and handbook. Check the grader against both submissions. Exercise malformed output, partial work, timeout and infrastructure failure. Record the distinction between a failed attempt and a failed harness.
3. Trace scoring through `src/spud/metrics.js`. Check a historical recording as well as a new one. Keep incompatible grades in separate conditions. Preserve stable challenge IDs for existing contracts.
4. Run `node --test test/spud-benchmarks.test.js` and the affected local fixtures. Run the matching browser fixtures if execution changed. Reserve live provider runs for requests covering their data transfer and cost.

Report deterministic fixture results separately from actual model observations. For a UI change run the production story and route checks. Document the new contract and rebuild the handbook.
