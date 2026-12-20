# Author a project

Start here if you have a task and want SpudCode to build something you can check. You can do this in the installed app without editing the SpudCode repository or running a benchmark.

## Choose what to check

| Deliverable | Choose | Evidence to collect |
| --- | --- | --- |
| A browser app with separate modules | [Modular website](./browser-projects.md#build-a-modular-website) | A saved result check, a manual workflow and an offline export |
| A calculation on JSON data | JavaScript function or Python applet | Input and expected output pairs |
| A spreadsheet report or chart | [Data Applet](./browser-projects.md#build-a-spreadsheet-app) | Sample input, calculated rows and reopened downloads |
| A page with buttons and fields | Interactive form or Interactive website | Startup check and manual interactions at two widths |
| A calculation on three integers | WebAssembly function | Signed 32-bit inputs and result |
| A Python function in Linux | Docker Python function | Examples run in a fresh container |
| A service, command or query | [Docker template](./projects.md) | Template tests and a realistic usage example |

A website can load successfully and still calculate the wrong amount. When the formula matters, try the function first and keep the same examples for the finished interface.

## Build a meeting calculator

1. Open **Projects → New project**. Filter **Environment** to **In browser** and choose **JavaScript function**.
2. Name the project **Meeting cost**. Use the following **Function task**.

> Accept an array of three small integers [people, minutes, hourlyRateCents]. Return the total cost in integer cents. Round to the nearest cent with halves up. Return -1 when people is below one or minutes or rate is negative. Allow zero minutes and a zero rate.

3. Choose **Edit as JSON**. Replace the example list with these pairs.

```json
[
  [[6, 30, 8000], 24000],
  [[0, 15, 100], -1],
  [[2, 0, 500], 0]
]
```

Each outer row contains one input and one result. Six people at $80 per hour for half an hour cost $240, so the first result is 24000 cents. A quoted "24000" would be a string.

4. Select **Guided checks** and create the project. Run **Run checks** before asking for edits. The starter returns null. A failure here confirms the examples distinguish it from a solution.
5. With a local model selected, ask it to implement the task in `app.js` and run the examples. The worker calls synchronous `main(data)`. Keep browser controls, Node APIs and imports out of this function.
6. Inspect the changes and run **Run checks** again. Confirm all three results. If the model returns dollars, point it to the first example and ask for a change to the return value.

## Change a requirement

Open **Task & examples**. Add input `[1,30,1]` with output `1`. This is half a cent. A solution that truncates instead of rounding will fail. Save, rerun checks and inspect the first mismatch before changing the code.

Use **Instructions** on the project overview for lasting constraints such as “Keep calculations in cents.” Use the current conversation for a single repair. **Workflow for new sessions** sets the next session's default. **Workflow** in Workspace applies to the current session.

## Hand off the work

Save the named project and record the revision, task, examples and check results together. Sessions in one project share files. For independent alternatives, create separate projects. Review [sessions and exports](./sessions.md) before sharing a recording.

For a fair evaluation, keep additional cases outside the prompt and example list. [Design an independent benchmark](./author-benchmarks.md).
