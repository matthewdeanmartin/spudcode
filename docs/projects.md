# Projects and checks

Use **Projects** or the terminal chooser. Run `npm run templates` for the template IDs. Each template has a small file layout and a fixed check command. The simpler `--starter --stack python` option seeds files without the full template workflow.

| Project | Verification |
| --- | --- |
| Python CLI or Flask service | pytest |
| Browser ES modules or Hono API | node:test |
| Ruby Sinatra service | Minitest |
| PowerShell 7 functions | Pester |
| Bash functions | Bats |
| SQLite query and fixture | Result row comparison |

[Inspect the actual layouts and gates](https://github.com/matthewdeanmartin/spudcode/blob/main/templates/README.md).

## Where files live

A temporary project lives in memory. Name it with **Projects** or `/name` before closing. The installed app autosaves named projects in `~/.spudcode/projects` with up to 12 revisions. The Pages demo saves only in browser storage. Use fictional examples there.

**Files** supports browsing, search and manual edits. A project can hold 32 text files in its root and approved template directories, 64 KiB each and 512 KiB serialized. Use `--include NAME` once per current-directory input. Include only files the model may read.

**Export to folder** in supported browsers or `/save DIRECTORY` writes a fresh subfolder. Exports are independent copies. No Git installation is required.

## What the harness does

The model receives the stack conventions, task and tool descriptions. It can search, read, patch, replace, take notes, consult debugging or testing guides and request checks. A failed patch unlocks checked unified hunks. Repeated outcomes trigger guidance and eventually a stop.

The workflow is a state machine with loops. A template can trigger checks on the first complete edit and again before delivery. Failures return the model to layout, syntax or test repair. The session can recover a previously verified snapshot. Review the assertions and the final code.

In sandbox mode **Run checks** and `/check` use Docker without inference. Each execution gets a disposable copy with no network or host project mount. Shell edits disappear. File tools update the project. A missing image blocks execution. Rebuild images with `npm run images` after a template runtime upgrade.
