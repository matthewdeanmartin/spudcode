# Golden potatoes on ten office websites

The same ten OpenRouter models tried the same ten sites once each. **53 of
100** earned all nine points, down from 57 in the [previous run](lint-web.md).
Scores totaled 648/900, down from 676. Across matched attempts, 18 improved,
61 tied and 21 declined. Cost fell from $0.06649 to $0.05315 (20%).
All 100 attempts were graded. See the [task scores and costs](gold-web.csv).

In Analytics choose **Campaign · Golden potatoes · 10 websites · wKyHZr**.
Use Combined frontier for scores and Recordings with the Websites filter
to open the 53 perfect sites.

| Model | Prior points | Points / 90 | Prior perfect | Perfect / 10 |
|---|---:|---:|---:|---:|
| Mistral 5 Nano | 89 | 90 | 9 | 10 |
| Qwen4 35B-A3B | 90 | 88 | 10 | 9 |
| GPT-4.1 Nano | 90 | 85 | 10 | 9 |
| Ministral 8B | 83 | 84 | 5 | 6 |
| GPT-OSS 20B | 90 | 81 | 10 | 9 |
| Nemotron 3.5 Lightning | 68 | 81 | 6 | 7 |
| Ministral 3B | 74 | 66 | 4 | 3 |
| Mistral Nemo | 40 | 39 | 0 | 0 |
| Command R7B | 38 | 34 | 2 | 0 |
| Gemma 3 12B | 14 | 0 | 1 | 0 |

## What the checks caught

The harness stopped 63 attempts on a passing save. Of those, 53 earned
full marks and 10 failed at least one private check. Across all attempts,
33 saw an automatic failure, nine subsequently passed the public checks
and four of those nine earned full marks. The new follow-up exercises
the same page along a different path from the private sequence. The nine
scoring checks are unchanged.

Nemotron scored 9/9 on pagination (previously 2), routing (6) and stock
cart (6). Its incident board rose from 0 to 7. The public example checked
the empty filtered list, so plain text passed. Private checks required
actual list items when populated. Its reorder app rebuilt the dropdown
and lost the selected task. Up stayed disabled. A useful next diagnostic
would report the selection before and after the change handler when a
subsequent click times out.

Gemma left all ten projects incomplete. Six replies ended empty. One
answer wrapped calls in Python with triple-quoted strings. GPT-OSS lost
all nine smart-search points by returning source in Markdown. No live
run recorded an extracted tool call. Offline replay recovered Nemotron's
previous incident-board write_file answer. The parser accepts complete
calls to advertised tools with JSON arguments and leaves prose and raw
source alone.

One run per pair with several simultaneous changes cannot isolate the
effect of stopping early. Gemma and GPT-OSS alone account for 23 of the
28 lost points, all from projects that never reached a public pass.
