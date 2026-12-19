# Harness trends across four challenges

The new runs recovered much of the ground lost in the test-first stage. The size of the gain depends on the baseline. Both editing modes produced ten perfect submissions out of forty on current grading. Granite was the only model to solve all four in one mode, using whole files.

## What the graph compares

[Open Harness history](https://spudcode.local/#/analytics/trends?source=Harness%20history%20%C2%B7%20four%20challenges) · [Scores and costs](harness-trends.csv) · [Timing and three-minute snapshots](harness-timing.csv)

The ten models come from the published capability panel. Each attempted all four tasks once with tools and once with whole-file replies. Both batches used four concurrent workers, neutral starters and a 766-second budget per attempt. Tools ran first. Whole-file mode offered zero model tools. The harness applied file replacements and ran public checks automatically. The prompt, feedback timing and stopping rules therefore changed together.

Second Date grades a terminal program. Kiosk grades the JavaScript store logic. Password and Reader grade Python command-line programs. These runs tell us little about browser layout, DOM interactions or the newer office applet diagnostics.

The chart uses the historical nine checks per task. For Password and Reader we ran the old grader offline on the final submissions and cached the first result. Recordings keep the current Password v2 and Reader v3 grades. Random test samples can vary. A blank score denotes no graded submission. Totals count missing submissions as zero. Matched comparisons drop both sides when either had a provider error or no response.

S42 covered only Password and Reader. The latest earlier Second Date and Kiosk runs were S27 with test-first instructions. S22 used a closer starter strategy. The dashed lines on the chart span skipped challenges. The two new columns compare editing modes on the same harness version.

## Results

Each model can earn 36 points and each task 90. Perfect counts use current grading.

| Model or task | Tools historical | Whole historical | Tools current | Whole current | Tools perfect | Whole perfect |
|---|---:|---:|---:|---:|---:|---:|
| Second Date | 58 | 60 | 58 | 60 | 2 | 2 |
| Kiosk | 42 | 57 | 42 | 57 | 2 | 4 |
| Password | 45 | 50 | 43 | 43 | 2 | 1 |
| Reader | 52 | 45 | 43 | 40 | 4 | 3 |
| Qwen3.5 9B | 34 | 22 | 33 | 21 | 3 | 0 |
| Ministral 3B | 0 | 6 | 0 | 6 | 0 | 0 |
| Ministral 8B | 25 | 34 | 21 | 34 | 0 | 2 |
| Granite 4.2 8B | 27 | 36 | 27 | 36 | 3 | 4 |
| LFM 3 1.7B | 11 | 8 | 11 | 8 | 0 | 0 |
| Ternary Bonsai 2 9B | 17 | 18 | 17 | 16 | 1 | 1 |
| Qwen3 VL 8B | 13 | 14 | 8 | 13 | 0 | 0 |
| Gemma 3 12B | 14 | 17 | 14 | 13 | 1 | 0 |
| Qwen3 14B | 24 | 24 | 24 | 21 | 1 | 1 |
| Ministral 14B | 32 | 33 | 31 | 32 | 1 | 2 |
| Total | 197 | 212 | 186 | 200 | 10 | 10 |

## How much evidence is there for improvement?

| Historical grading, matched attempts only | Pairs | Points before | Points after | Two-sided p |
|---|---:|---:|---:|---:|
| Latest available to tools | 38 | 116 | 191 | .035 |
| Latest available to whole files | 38 | 116 | 196 | .031 |
| S22 starters plus S42 to tools | 37 | 139 | 191 | .121 |
| S6/S7 plus S42 to tools | 38 | 173 | 191 | .654 |
| Tools to whole files | 40 | 197 | 212 | .492 |

The latest comparison is encouraging. Second Date and Kiosk alone rose from 42 to 100 points with tools. Their earliest combined score was already 99. The evidence supports a rebound from a weak stage. A steady upward trend remains uncertain.

For each comparison, sum differences within each model, then flip each model's sign independently across all 1,024 combinations. The p value counts absolute totals at least as large as observed, assuming symmetric independent model differences. These exploratory comparisons share data, include related models and have no multiple-testing adjustment. Model and provider drift, strategy changes and one sample per cell limit causal claims. The UI's same-model filter requires coverage across every displayed stage and can retain fewer cells than a two-stage comparison.

## Cost and speed

| Mode | Reported USD | Input tokens | Output tokens | Wall minutes | Worker minutes awaiting responses |
|---|---:|---:|---:|---:|---:|
| Tools | 0.3206 | 4,366,605 | 461,148 | 32.1 | 99.9 of 119.6 |
| Whole files | 0.2456 | 761,171 | 1,076,694 | 43.4 | 131.0 of 145.0 |

These are sums of provider usage reports. Seven interrupted requests and two HTTP 502 responses lack usage data. Worker time overlaps across four slots. Response time includes network and provider delays. The harness sends discrete requests with local work in between. A slow response may involve waiting or active generation.

Try six workers and schedule historically slow tasks early. Replaying the same durations in the same order with six slots predicts 21.9 and 30.5 minutes respectively. Eight predicts 19.3 and 25.3. These projections exclude setup, final grading and any additional contention or rate limiting. Track 429s and provider failures before increasing concurrency further.

Reserve a three-minute cutoff for screening. Replaying saved revisions at 180 seconds with four slots projects 19.2 and 20.5 minutes. Current scores fell from 186 to 177 for tools and 200 to 164 for whole files. Perfect counts fell to nine and six. Granite Reader had no submission at three minutes in either mode and ultimately scored nine in both. The replay verifies revision hashes and regrades changed snapshots offline. It cannot predict how a model would respond to an announced shorter deadline.

To reduce spending, test a rule that detects repeated failures even when files change. Give one targeted diagnostic before stopping. Check required interfaces before accepting a public pass. For example, Qwen3.5's whole-file Kiosk passed its own checks with getPosts() where callers needed posts(). Keep private tests out of feedback.

