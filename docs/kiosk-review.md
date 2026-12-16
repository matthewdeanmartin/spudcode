# Why a kiosk run fell from 9 to 1

On Kiosk the ten models passed **54/90 checks with neutral starters** and **29/90 with compact skills**. Four models account for the entire drop. Qwen3.5 9B and Qwen3 14B each lost eight points, Qwen3 VL 8B lost six and Granite 4.2 8B lost three. Six models had the same score in both conditions. Missing submissions count as zero. These checks grade the store, not browser interactions.

The skills condition included a short project guide in the system message. Neither group called the optional skill tool on Kiosk. The guide recommended keeping DOM code separate, using module imports with extensions, testing with fake dependencies and wiring controls in HTML. It did not prescribe the implementation. The runs took place on different harness revisions with one sample per condition. The data shows how the failures unfolded. It cannot establish that adding the guide caused them.

## Qwen3.5 9B

The neutral run took **27.1 seconds**. Eight tool calls produced four changed files, two successful checks, a file listing and a read. The submitted tests caught a deliberately broken store. In the skills run the same model made **24 tool calls in 69.6 seconds**. Five full writes, four patches, five test runs, nine shell calls and one read consumed all 24 turns. All four patches changed the file. The trouble here was deciding what to fix.

These event numbers refer to the original private trace. In the installed app use **Benchmarks → Inspect a private benchmark trace** to open a run JSON. The public replay removes private fields and renumbers events.

| Events | Recorded evidence | Consequence |
| --- | --- | --- |
| 5–16 | The store passed an unchanged module-load test, then the model wrote the UI and its own tests. | The first snapshot was eligible for automatic restoration before behavior was tested. |
| 19–43 | The gate reported no passing tests. The shell tried a nonexistent /testbed. Two direct runs reported an undefined beforeEach and then afterEach. Both returned exit code zero. | The model spent several turns rediscovering runner output that the gate could have summarized. |
| 47–55 | Direct output reported “Assignment to constant variable.” The model rewrote the store. | The next failure moved to persistence. |
| 59–70 | The test expected one post after reload and saw zero. Reading the test revealed that it called `storage.clear()` before constructing a second store. | It had erased the very state it expected to retain. A reload should keep the dependency's contents and recreate the client. |
| 73–91 | Two test patches landed. The assertion still failed. The final diagnostic created a post, cleared storage and saw an empty result. | The probe reproduced deletion. The model ran out of turns before resolving the contradiction. |
| 92–93 | The harness selected its earlier snapshot and reported passing public checks. Only the store differed from the starter. | The restored tests passed even with a deliberately broken store. Only the independent empty-state check passed. |

The graded store declares `const data = load()` and reassigns it on first use. That throws when storage is empty. The final probe before rollback could create a post. So we know the later attempt behaved differently. The older recorder kept tool results and the submitted files, without a complete history of model responses or intermediate file bodies. We cannot score the discarded attempt or assume it was correct. The later smoke-test label fix made the restore more visible but still allowed that selection.

## What generalizes

Granite also reverted to a store-only snapshot. It repeatedly tried to enter disposable directories from previous shell calls. Qwen3 14B restored a partial snapshot after a deadline. Qwen3 VL 8B repeatedly edited tests and hit a similar loader failure without any restore. That makes three priorities worth testing across unrelated apps.

1. **Preserve the first actionable diagnostic.** Report the failing phase, relative path, location, exception and one expected/actual pair. Distinguish a setup exception from a failed assertion and a suite with no discovered tests. Keep raw worker output available in X-ray. Sprint 28 implements the Node suite diagnostic and shortens scratch paths. Replaying the captured zero-exit failure now exposes the missing hook.
2. **Separate the last attempt from the strongest evidence.** Keep both snapshots. Never automatically replace newer work with a snapshot backed only by starter checks. Show exactly which production files and tests each revision exercised. In experiments grade both offline after the session, with one primary submission selected in advance. Never feed hidden grading results to the model.
3. **Detect repeated failure causes across successful edits.** Track the clean exception, test name and location across patches. After two repeats offer the relevant setup, action and assertion plus a read of the implementation. Ask which state must persist and which operation changes it. Let the model fix the test, fix production code or explain the blocker. A changed file alone is weak progress evidence.

For a follow-up, alternate guidance on and off on the same revision and provider, repeat pairs and reserve an unseen challenge. Measure time to first runnable test, repeated root causes, lost edits on restore, submissions and independent checks. Keep the one-pass limit. Test each intervention separately.

[Model-by-model comparison](https://github.com/matthewdeanmartin/spudcode/blob/main/bench/results/spud-s23.md) · [Benchmark guide](./benchmarks.md)
