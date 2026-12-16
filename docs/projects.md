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

The starter smoke test establishes that the environment works. An unchanged scaffold or edits confined to tests and documentation cannot pass the delivery gate. If the implementation changes and the only tests are the starter checks, Workspace labels the result **Starter checks only**. A changed implementation and passing tests still need human review against the requested behavior.

The workflow is a state machine with loops. A template can trigger checks on the first complete edit and again before delivery. Failures return the model to layout, syntax or test repair. The session can recover a previously verified snapshot. Review the assertions and the final code.

In sandbox mode **Run checks** and `/check` use Docker without inference. Each execution gets a disposable copy with no network or host project mount. Shell edits disappear. File tools update the project. A missing image blocks execution. Rebuild images with `npm run images` after a template runtime upgrade.

## Conversations

Choose **Session Project** for a standalone conversation without files, tools or automated checks. Use `npm run cli -- --template session --name Notes` for the same experience in a terminal.

Each named project has a session selector. Start fresh with **New session**. Reopen archived conversations or read transcripts in **Manage sessions and transcripts**. Files and revisions belong to the project. Each conversation keeps separate messages and tool notes. The installed app sends at most six recent conversation messages, each limited to 2,048 characters, plus the current request and current turn. A change to the files invalidates old model context. The transcript stays readable.

Transcripts can include private prompts, answers and tool results. Named projects including revisions and transcripts have a 32 MiB storage limit in the installed app. An autosave conflict leaves changes in memory. Export files before closing if saving fails.

## Start a turn from a file

Open **Files**, choose a file and select **Ask about**, **Change**, **Write tests for** or **Review**. Edit the suggested request in Workspace and send it. The installed model receives a path and can use its tools to inspect the project. The file is a focus hint, so other project files are still available. Review changes and run checks afterward.

In the public demo Eliza uses read and patch tools for practice comments. The demo cannot download models, contact providers or execute project code. Browser sessions use local storage, with one level of edit undo. Use one tab at a time.

## Test first (experimental)

In a sandboxed Python or JavaScript template, select **Workflow → Test first (TDD)**. Or use `/strategy tdd` in the CLI. The default is **Guided checks**. The choice applies to the open project across its sessions until you switch projects or change it. Each request starts a fresh cycle.

1. The agent can inspect files and must change the template test first. The harness runs it immediately.
2. An import failure opens a setup step for a stub. Setup alone cannot satisfy red. An assertion failure in the designated file unlocks implementation.
3. The agent edits, investigates, and calls `run_tests`. A changed test restarts red. If the corrected test already passes, the harness also tries it against the earlier implementation in a disposable copy. A failing assertion there can confirm red. A passing suite allows refactoring, another test cycle or a final answer. Delivery rechecks the files. Prior passing snapshots remain available if an attempt fails.
4. Open **X-ray** for phase changes, Docker commands and output. A passing test does not prove the assertion reflects the intended behavior. Use Guided checks for exploration, questions or tasks that should already pass.

Other stacks still use Guided checks. The public demo plays recordings and cannot run these tests.

In Test first, premature edits are held for the current request (up to eight paths). The model can use `apply_draft` after a failing assertion or write a new implementation. Repeated diagnostics across edits trigger a reminder to check the premise of the test. Starter-only checks are retained in revision history and cannot automatically replace a later attempt.
