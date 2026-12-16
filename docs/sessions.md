# Read a session

In a workspace, choose **Open viewer**. To inspect an old run, choose **Session viewer → Open session JSON**. It reads a private recording in this tab. It leaves the project, files and model context alone. Choose **View current session** to refresh a snapshot during a long task.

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

**Export session** provides four formats. The viewer also offers the same downloads.

| Format | Use |
| --- | --- |
| Miniwebsite | One self-contained HTML file. Open it in a browser without a server or connection. Includes all seven views and the raw recording. |
| HTML report | A static, printable summary with links to failed calls and a full timeline. Works with scripts disabled. |
| Markdown | Plain text report with arguments, outputs and file changes. |
| X-ray JSON | Reopen or reanalyze the recorded events. |

All four can contain private code, prompts, model names, paths and command output. The miniwebsite and JSON include raw events. Review before sharing. A session snapshot describes past activity. Export the actual project separately from **Files**.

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
