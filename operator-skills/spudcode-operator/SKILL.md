---
name: spudcode-operator
description: Use when helping an end user install or operate SpudCode, turn requirements into local model tasks, compare existing runs or hand off work to an air-gapped machine. For application source changes use contributor skills.
---

# Operate SpudCode for a user

Work from the user's installed release. Identify the objective, allowed data boundary, target environment, available model and definition of done. A frontier assistant can plan and review from sanitized requirements while an isolated model handles local files. Keep private examples, recordings and credentials on the approved machine.

## Discover the installation

In the checkout read `llms.txt`. Use `node scripts/handbook.cjs --read spudcode-capabilities.json` for the release inventory without starting a server. With Node.js 22.13+ run `node scripts/handbook.cjs` for documentation without installing packages. Resolve `/llms.txt` and `/spudcode-capabilities.json` against the printed loopback origin. In a public Pages deployment use the site subpath. The manifest describes the release. Confirm actual model, runtime and tool availability before promising execution.

Use `node bin/spud.js --templates` for the template catalog on a prepared machine. For air-gapped deployment follow `docs/offline.md`. Check for missing packages before using npm launchers. Skip hosted providers in an isolated environment.

## Prepare a bounded task

1. Separate the deliverable from the acceptance criteria. Ask for missing units or failure behavior when they change the answer. Choose one small function, website or template.
2. Give the local agent a concrete signature, allowed files, constraints, public examples and stop condition. Keep independent evaluation cases outside the visible project. Preserve the user's original files when creating alternatives.
3. For **Projects → New project → JavaScript function**, paste this task into **Function task**.

> Return the total price in cents for [quantity, unitCents]. Both values are integers from 0 to 10000. Return -1 for a negative input. Implement main(data) in app.js. Run public checks and report any mismatch.

Paste `[[[3,125],375],[[0,50],0],[[-1,50],-1]]` under **Edit as JSON**. Select **Guided checks**. After the attempt independently verify that [2,0] returns 0 and [2,-1] returns -1. Keep the independent cases out of the model prompt.

## Operate within available access

- With terminal access on a staged machine start `node bin/spud.js --web --mode browser --no-browser`. Keep the one-time link private. Use the browser interface for custom project settings and examples.
- For a prepared Docker workspace and approved local provider, a one-shot example is `node bin/spud.js --mode sandbox --template python-cli --task "Implement a CLI that doubles one integer. Test zero and negative inputs."`. Review the printed snapshot before retaining it.
- For **Benchmarks → New benchmark**, select a supplied challenge and the intended provider explicitly. Match runtime, tool menu and limits when comparing recordings. For a custom task use the manual workflow in `docs/author-benchmarks.md`. The picker has no custom grader import.
- If you only have text access, deliver a paste-ready task, example pairs, exact UI steps and expected outputs. State what remains unexecuted. Do not simulate successful tool calls or use internal browser endpoints as a public API.

## Return evidence

Report the environment, model, changes, checks actually observed, failures, and what remains unverified. Keep the original grade when continuing an artifact. Distinguish a saved file from a passing test and a passing example from independent acceptance. A successful local implementation can be reused without sending its source to the planning model.
