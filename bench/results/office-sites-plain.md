# Plain English websites · Liquid LFM3 1.7B

**11 of 50 websites passed all nine checks (22%).** In Analytics, open
**Passing websites**, select **Campaign · Plain English websites · Liquid 1.7B · KONunD**
and choose **Open website**. Use **All website attempts** to see failures.

| Measure | [Earlier run](office-sites-liquid.md) | Plain English |
|---|---:|---:|
| Perfect websites | 7/50 | 11/50 |
| All six interactions passed | 7/50 | 12/50 |
| Points | 217/450 | 265/450 |
| Median turn of first write_file call among attempts that made one | 1 | 6 |
| Reached turn limit | 18 | 40 |
| Stopped on truncation | 10 | 2 |
| Recorded cost including interruptions | $0.2732 | $0.2718 |

Both runs used the same 50 tasks, 18 turns, 32 tools, 300 seconds and
temperature 0.2. Each task had one graded attempt per run. The [new requests](../office/web/sites.js)
separate everyday instructions, one worked example and the required HTML IDs.
All six interactions stayed the same. Replaying the earlier files with
the current grader preserved all seven passes. The stricter dropdown check
reduced one partial score by one point. Recovery, diagnostics and tool
instructions also changed, so the difference cannot be attributed to wording alone.

| Level | Passed | Passing tasks |
|---|---:|---|
| 1 | 1/10 | desk-counter |
| 2 | 4/10 | badge-form, booking-dates, expense-split, room-vote |
| 3 | 3/10 | checklist, roster, ticket-queue |
| 4 | 3/10 | budget-bar, csv-table, smart-search |
| 5 | 0/10 | None |

## Where the harness could help

All 50 began with a file listing, compared with two previously. Try telling
the bot up front which files already exist and that it can immediately
write the first file. Eight attempts triggered the truncation retry. Six
continued to the turn limit, two truncated again and none passed.

Eleven saved scripts had syntax errors. Ten reported a missing closing
parenthesis after an argument list. Nine of those ten received that message
during testing. For example, directory received it on turn 15. Parsing the
saved app.js locates the error at line 43. A useful recovery step would
check syntax after a save, show a short excerpt with the file and line,
ask the bot to patch the source, then rerun the browser checks. No submissions
were repaired or awarded extra credit.

## Cost

The 844 OpenRouter replies used 1,524,639 input and 1,102,907 output tokens.
Summing the reported usage costs gives $0.27176, or 0.54 cents per attempt
and 2.47 cents per pass including the failed attempts. At [OpenRouter's
listed rates](https://openrouter.ai/liquid/lfm-3-1.7b) of $0.08 per million
input and $0.20 per million output tokens, the uncached estimate is $0.343.
The recordings lack a cache breakdown, so the exact discount is unknown.
