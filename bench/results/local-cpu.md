# What a small model did on a laptop CPU

December 21, 2026. Intel i7-8750H (6 cores, 2018), no GPU used. Ministral 3 3B Instruct, Q4_K_M, in a CPU build of llama.cpp b13549 with 5 threads and a 16,384-token context. Other tests were running on the same machine, so times are rough. All data was invented.

## Mileage calculator

| Editing mode | Limit | Score | Time |
|---|---|---:|---:|
| Tool calls, earlier Gallery run, server settings not recorded | 5 min | 2/9 | stopped at the limit |
| Whole files | 25 min | 9/9 | 6.5 min |
| Whole files | 25 min | 7/9 | 2.9 min |
| Whole files | 25 min | 9/9 | 2.6 min |

The 7/9 run passed both public examples, then got rounding and zero miles wrong. More time was not what helped. Whole-file replies avoid the back and forth of tool calls. Three runs of one easy task cannot predict success on another app. The Gallery now allows local models 30 minutes and picks whole files or edits by model.

A fourth run used the Gallery with its new 16,000 token limit. It scored 8/9 in 5.6 minutes and 1,393 output tokens, about 5 tokens a second. The first save scored 6/9, and one repair fixed two more checks.

## Comparing jobs with a resume

The [job-match example](../../examples/job-match/README.md) compared one resume with eight job descriptions of about 1.5 pages each. The expected answers were two good fits, three partial fits and three poor fits.

The final version took about 45 seconds a row. The good fits scored 4 of 4 and 5 of 6, the partial fits 1 or 2 of 5 or 6, and the poor fits 0. It wrongly said the resume did not mention Git. An earlier prompt gave the same three groups but listed invented requirements, which code now removes.

These jobs were easy to tell apart. Longer descriptions take longer, and real listings overlap more.
