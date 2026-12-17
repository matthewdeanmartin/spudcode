# Coding milestones

Use **Analytics → Milestones** for model comparisons. Select a model, problem, strategy or recording type. Each time in the attempt table links to the exact recorded event. Session Viewer → Statistics shows the same measurements for the selected task, including Eliza practice sessions and imported recordings.

The benchmark observes the usual application challenges. It adds no instructions, extra model calls or automatic edits. A successful implementation can skip file reads or repairs. Count milestones separately and keep the independent grade.

## Running it

- `npm run bench:challengers` runs one template pass for each of the four apps with Nova Micro and Command R7B. Uses the usual Docker sandbox and configured OpenRouter key. Skips inference in CI. The historical `--all` cohort remains unchanged.
- `npm run bench:milestones -- <batch-directory>` reads completed JSON recordings offline. A single run or session export also works. Use a trusted recording folder. The output includes model identifiers and timings. Review before publishing.
- The installed report reads local application recordings, including archived batches. The Pages demo uses its bundled redacted replays. Compare within the same evidence type. The report excludes standalone shell and hunt scores.

## Interpretation

| Evidence | Credit |
|---|---|
| Reply | First visible model message or proposed tool call |
| Code in chat | Fenced code indicator only. Does not establish a submission. |
| Valid call | First request confirmed by a successful tool result. Uses result time when the request was omitted. |
| Read file | Successful read_file call. Shell commands and implicit context are excluded. |
| Source edit | Recorded change to a source file outside test paths. Even a comment can count here. |
| Syntax | First observed passing syntax gate or supported template build after an application change |
| Test passed | Evidence of a passing test after source and test changes, including partial pytest or Node test success |
| Test syntax fix | Syntax went from failing to passing after test-only changes |
| Source repair | Failed syntax or test gate, intervening source change, then success on that gate |
| Tests green | Passing tests gate after changes to both implementation and tests |
| Complete | Independent 9/9 grade on the final submission |

Milestone times start at the first recorded event. The application timer covers the agent session and excludes independent grading. Completions per hour use cumulative attempt time, even when runs overlap. Completions per USD use reported costs. Missing denominators remain unknown. Partial and public recordings can omit successes. Eliza has no execution or independent grader.

## First challenger batch

16 December 2026 · OpenRouter · one template pass per app · four concurrent workers · current working tree based on 691c2b1, including in-progress harness changes. Private recordings stay under the ignored benchmark root.

| Model | Second Date | Kiosk | Password | Reader | Total | Summed agent time | Reported USD |
|---|---|---|---|---|---|---|---|
| Amazon Nova Micro | 0 · 24.1 s | 2 · 30.2 s | 2 · 35.0 s | 0 · 72.6 s | 4/36 | 161.9 s | 0.01573 |
| Cohere Command R7B | missing · 19.3 s | missing · 16.6 s | missing · 27.9 s | missing · 34.4 s | 0/36 | 98.3 s | 0.00155 |

Missing submissions contribute zero. The recorded sessions spanned about 74 seconds. Nova's kiosk request ended with HTTP 424 after 14 calls. The independent grader still scored the saved project. No second attempt replaced it.

Nova performed 51 successful tool calls out of 71. It changed source and reached a successful syntax check on all four tasks. Only Reader recorded a successful file read. Its test syntax recovered at event 108, before its first successful read at event 342. Neither model demonstrated a source repair or passing changed test in these recordings.

Command R7B returned fenced code in every task and made zero tool calls. These are observations about this provider and harness configuration from one pass. A useful next experiment is to compare the same model with feedback after the first code block that leaves the workspace unchanged.
