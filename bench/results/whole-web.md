# Golden potatoes with whole-file editing

**65 of 100 sites earned 9/9**, up from [53 with model tools](gold-web.md).
The same ten models attempted the same ten tasks once each. SpudCode
advertised no tools, supplied the current files and accepted named,
fenced file replacements. It ran the public browser checks after each
valid batch. The final 9-point grader and 300-second limit stayed the same.
All 100 attempts earned points. The reported cost was $0.06296, up from
$0.05315. The additional 12 perfect sites cost just under one cent in total.

In Analytics select **Campaign · Golden potatoes whole files · 10 websites · HcLLvC**.
See [task scores, replies and costs](whole-web.csv).

| Model | Prior points | Whole files | Perfect sites | Model replies | Reported USD |
|---|---:|---:|---:|---:|---:|
| Mistral 5 Nano | 90 | 90 | 10 | 10 | 0.00475 |
| Nemotron 3.5 Lightning | 81 | 90 | 10 | 10 | 0.00657 |
| Qwen4 35B-A3B | 88 | 90 | 10 | 10 | 0.01555 |
| GPT-OSS 20B | 81 | 89 | 9 | 10 | 0.00270 |
| GPT-4.1 Nano | 85 | 88 | 9 | 10 | 0.00254 |
| Gemma 3 12B | 0* | 85 | 5 | 20 | 0.00328 |
| Ministral 8B | 84 | 81 | 5 | 29 | 0.00602 |
| Ministral 3B | 66 | 69 | 2 | 101 | 0.01497 |
| Mistral Nemo | 39 | 62 | 4 | 48 | 0.00172 |
| Command R7B | 34 | 56 | 1 | 46 | 0.00487 |

## Interpreting the scores

The original end-to-end comparison is 648 versus 800 points out of 900.
Across all 100 pairs, 36 improved, 53 tied and 11 declined. The asterisk
marks the old Gemma total. Six of its ten attempts produced only empty
responses. Analytics now excludes those six from programming scores and
shows them as ungraded. For the 94 pairs with usable responses on both
sides, perfect sites increased from 53 to 62 and points from 648 to 749
out of 846.

Gemma used DeepInfra throughout both campaigns. Its five imperfect
websites all earned 8/9. Examples include dropping a duplicate name and
showing the wrong result after checkout. The result supports choosing
whole files for this combination. It cannot identify where the earlier
tool responses went missing. Other models could change hosts between
requests. One sample per pair cannot isolate the effects of routing,
prompt changes and sampling.

All 100 recordings had empty tool menus and zero model tool calls.
80 sites passed public checks. Of those, 15 missed at least one private
check. Six attempts ended with invalid formatting after saving some work.
Ministral 3B needed 101 replies for ten sites, so resending the files
can be expensive for models that need many rounds.

## Browser grading review

Initial grades totaled 789/900 and 62 perfect sites. A reference app
also timed out during concurrent browser testing. Replaying saved
submissions with grader timeouts revealed four stable changes. Two
independent replays agreed on every check in each corrected submission.
The original recordings are intact. Separate review records link to them
by content hash. No model was called and no submitted file changed.

| Submission | Initial | Reviewed |
|---|---:|---:|
| Gemma, stock cart | 3 | 8 |
| GPT-4.1 Nano, smart search | 7 | 9 |
| GPT-4.1 Nano, stock cart | 8 | 9 |
| Qwen4, file pagination | 6 | 9 |

The other three timeouts reproduced their original scores. Any effect
of slow public checks on model edits remains in the recordings.
