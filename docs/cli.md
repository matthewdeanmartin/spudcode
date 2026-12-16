# Terminal commands

Run `npm run cli` or `make cli`. Choose a template and name it. If you have saved projects, press O to reopen one. Enter opens a temporary Python workspace. Type ordinary text to give the model a task.

```sh
npm run cli -- --template flask --name "Weekly Reports"
npm run cli -- --open "Weekly Reports"
```

Use `/help` for the list. Interactive prompts can collect missing input. A final flag such as `--open` also prompts in a terminal.

| Command | Purpose |
| --- | --- |
| `/projects`, `/open`, `/new` | List, reopen or create named projects |
| `/name`, `/save` | Name temporary work or export a copy |
| `/sessions`, `/chat`, `/switch` | List, create or switch conversations in a named project |
| `/rename`, `/archive`, `/transcript` | Rename or archive the active conversation or read an earlier transcript |
| `/files`, `/show`, `/find` | List, inspect or search project files |
| `/strategy guided` or `/strategy tdd` | Choose the workflow for an open project. TDD needs a sandboxed Python or JavaScript template. |
| `/edit` | Replace one unique text fragment in a file |
| `/check` | Run template checks in sandbox mode |
| `/history`, `/diff [ID]` | List revisions or compare with a snapshot |
| `/undo`, `/restore [ID]` | Restore files and clear chat context. Check again afterward. |
| `/model`, `/stats` | Choose a served model or inspect session details |
| `/clear`, `/resume` | Forget chat or resume a pending handoff |
| `/bench`, `/runs`, `/replay` | Start a local benchmark, list runs or print a trace |
| Ctrl+C, `/quit` | Cancel an active turn or exit |

For scripts, supply all options. `--task TEXT` runs one task and prints the snapshot. The web app adds a full text editor and visual side-by-side benchmark comparison. The CLI prints local traces and supports exact single-fragment edits.

To start test first, run `npm run cli -- --template python-cli --name Reports --strategy tdd`.
