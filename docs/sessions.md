# Read a session

In a workspace, choose **Open viewer**. To inspect an old run, choose **Session viewer → Open session JSON**. It reads a private recording in this tab. It leaves the project, files and model context alone. The viewer lists recent saved conversations with activity and recent benchmark recordings. **View current session** appears after recording starts. Temporary links expire when the session closes.

**Open artifact** shows the final files captured at the end of the latest task in that conversation. A later task in the same conversation replaces its snapshot. Other conversations and manual file edits leave it intact. Older recordings may lack files. **Browse current project files** always opens today's shared files. [Try or export the result](./projects.md#try-and-keep-an-artifact).

## Where to look

| Question | View |
| --- | --- |
| Did it work? | **Overview** shows unresolved checks, the last recorded change and the answer. Compare what was saved with what the model claimed. |
| Why did it repeat a mistake? | **Run map** groups actions by reply. Click a step to jump to the exact call. |
| What did the worker run? | **Timeline** shows arguments, shell, project version when available, output, exit and feedback. |
| What failed? | **Failures** shows rejected arguments, failing checks, warnings and advice. Search by path or diagnostic. |
| Was a file actually changed? | **Files** distinguishes attempted writes, no-ops, changes and rollbacks. A memory note changes no code. |
| Where did time go? | **Statistics** separates model and tool timings, token rates, failed calls and sessions with multiple tasks. |
| What did the model see? | **Raw events** includes incremental inputs and provider responses when recorded. Input offset zero starts a fresh context. |

A model can request many tools in one reply. The harness executes those requests in order. For instance, a patch can operate on a file created earlier in the batch. The model can only react to the results in a later reply. Look for the next input event to see which results were returned.

**Compact** keeps errors visible and previews long arguments and changes. **Show all** expands all loaded activity at once. X-ray provides field search and event filters.

## Keep a private copy

In Workspace or Session viewer, **Export session** opens one dialog with four formats. In the installed viewer, **Continue as project** opens an editable continuation or saves an independent candidate. A recording without files can be attached with **Save to project**. [Start a project or attach a candidate](./projects.md#keep-a-benchmark-solution) without replaying its tools.

| Format | Use |
| --- | --- |
| Interactive replay | One self-contained HTML file. Open it in a browser without a server or connection. Includes all seven views and the raw recording. |
| HTML report | A static, printable summary with links to failed calls and a full timeline. Works with scripts disabled. |
| Markdown | Plain text report with arguments, outputs and file changes. |
| X-ray JSON | Reopen or reanalyze the recorded events. |

All four can contain private code, prompts, model names, paths and command output. The interactive replay and X-ray JSON include raw events and any retained artifact. Review before sharing. Choose **Download source ZIP** in the artifact for files alone.

Generate a report from an existing JSON export with Node.js. Each command creates a new file and refuses to overwrite one.

```sh
npm run report -- session.json session.site.html
npm run report -- session.json session.html
npm run report -- session.json session.md
```

Run `npm run report` for prompts. In the terminal assistant, `/transcript` prints a human-readable report for a named project's session.

## Reading the numbers

Elapsed time spans recorded events for one task. Effective tokens per second divides output tokens by model request time on calls with usage data, including transport and prompt processing. Decode speed appears only when the provider reports it. Tool totals may include automatic checks. Worker time overlaps those totals.

First save means the first persistent model edit. A successful run establishes that the command exited successfully. Public checks cover the configured gates. Starter checks alone cannot verify behavior. A later edit invalidates earlier proof. The reason a turn ended is separate from the evidence for its files.

Earlier recordings can lack arguments, file contents or timing. When two saved snapshots exist the report compares them. A single snapshot cannot establish what came before. A dash indicates unavailable evidence. The old abbreviated Markdown export cannot recreate missing events.
