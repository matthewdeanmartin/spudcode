# Projects across sandboxes and benchmark continuation

The acceptance journey starts with any of five meeting calculator targets. Pick an attempt, open its actual files in a project, ask for sales tax, check the result, close the app, and continue after restart. A user can also start directly with an empty template and use an ordinary development workflow.

| Sprint | Delivery and acceptance |
| --- | --- |
| 1 | Version projects, sessions, artifacts, benchmark recordings and checkpoints. Read v1 without rewriting on inspection. Reject unknown future versions before writing. |
| 2 | Save a continuation checkpoint at the end of a task. Bind conversation context to its file snapshot. Keep replay events separate from model messages. |
| 3 | Classify old recordings by recoverability. Recover original tasks, answers and submissions when available. Keep incomplete recordings viewable and explain missing files. |
| 4 | Define a shared template catalog with supported execution environments, language, output, starter files, tools, checks and export choices. |
| 5 | Replace the installed creation dialog with a searchable New Project page. Show descriptions and environment availability without opening each row. |
| 6 | Persist the environment per project. Docker hosts offer browser development too. Preserve unavailable Docker projects for inspection and editing without running commands. |
| 7 | Connect browser runtimes to named projects. Browser agents use the portable Session engine, a browser file copy and isolated browser execution. The server brokers model requests and stores snapshots. |
| 8 | Integrate browser editing, preview, tests, revisions, cancellation, session switching and reopen. Keep generated code out of host command paths. |
| 9 | Continue a session or benchmark in a new project. Carry its environment, files, task, recent conversation, supported settings and origin. Preserve the original grade. |
| 10 | Attach independent candidates to an existing project, compare their evidence and continue any of them in an independent working copy. |
| 11 | Keep direct development independent of scoring. Support template checks, investigation or test-first work where available. Provide a general browser website alongside specialized applets. |
| 12 | Validate legacy and v2 journeys across runtimes, teach the distinction between execution and preview, and document recovery, storage and compatibility. |

## Storage and trust

Project format and record schema versions are independent of revision hashes, harness commits, grader rubrics and template versions. Read older objects through migration functions. Write current versions only on an explicit save. An old conversation-only project may contain several candidates. The user chooses which to continue, so migration never overwrites that project's files or history.

The source attempt stays immutable. A continuation has its own identity, points to the source and can use another model. Only conversational roles from a bounded checkpoint are eligible for model context. Regenerate system instructions from local capabilities. Never execute historical tools, import credentials or supply private grader cases to the model.

Browser work needs a live tab for execution. Interrupted turns retain the last committed checkpoint. The normal project revision and concurrent writer protections apply to browser saves.
