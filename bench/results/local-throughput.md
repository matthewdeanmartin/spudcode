# Second Date on the local laptop

## What a 24-hour projection means

Each row is one trial. Count nonblank Python lines excluding whole-line
comments. Divide the final file size by the sum of agent time in both
passes and multiply by 86,400 seconds. The draft column uses creation
time alone, including the wait after writing. An unchanged line counts
once. The [counter](../dating-loc.js) measures exact lines retained in
order and counts a changed line as a deletion and an addition.
Model loading, grading and gaps between jobs are excluded.

| Model | Create → final checks | LOC draft → final | Added / removed | Agent seconds | Draft LOC/day | Final LOC/day |
|---|---:|---:|---:|---:|---:|---:|
| Granite 4.1 3B | 0 → 0 of 9 | 32 → 32 | 2 / 2 | 811.5 | 5,807 | 3,407 |
| Qwen3.5 2B | 0 → 0 of 9 | 24 → 24 | 0 / 0 | 731.0 | 7,088 | 2,837 |
| Granite 4.0 H Tiny | 0 → 0 of 9 | 29 → 29 | 0 / 0 | 1,064.2 | 3,642 | 2,354 |
| Ornith 1.5 9B | 7 → 7 of 9 | 33 → 33 | 0 / 0 | 3,467.1 | 1,056 | 822 |
| Qwen2.5-Coder 7B | 5 → 5 of 9 | 26 → 26 | 0 / 0 | 1,532.9 | 2,931 | 1,465 |
| Qwen3 4B Instruct 2507 | 0 of 9, creation only | 24 | — | 766.5 | 2,705 | — |
| Haiku 5.5 via OpenRouter | 9 → 9 of 9 | 32 → 32 | 0 / 0 | 22.8 | 247,764 | 121,253 |
| Luna via OpenRouter | 9 → 9 of 9 | 36 → 36 | 0 / 0 | 26.3 | 202,632 | 118,230 |

Raw output is a poor predictor of useful throughput. A 0/9 can still
include a working calculation. None of these local trials delivered a
fully passing application. Both remote reviews began with a passing game.
Differences in hardware, deadlines, tool routing and context preclude
ranking the underlying models from these rates. The [earlier trials](dating-two-pass.md)
describe the conditions and a separate CPU repair retry excluded here.
Repeated drafting of one short game cannot establish the size of a
maintainable application. Measure integrated features per hour and
follow-up edits at increasing dependency depths.

## Qwen3 4B Instruct 2507

Creation fbf8 wrote [24 lines](instruct-second-date/create/game.py)
at 5m 00s. The program exited normally on all nine inputs. It used
1 + quantity directly, omitted the logarithms and per-turn scores,
and skipped blank lines. It passed no transcripts or BEST checks.
The first coding call completed normally. A helper used all 512 tokens
in 137.2 seconds. The deadline cancelled the next request during prompt
processing. This trial ended after creation by request. No repair ran.

## Qwen2.5-Coder 7B

Creation 627a saved a [26-line draft](coder-second-date/create/game.py)
after roughly 6m 51s. It passed five transcripts and five of eight BEST
checks. It computes the formula correctly. Initializing the maximum to
zero breaks negative games. Malformed guesses can raise ValueError and
early EOF still prints BEST. The [repair](coder-second-date/repair/game.py)
in 0937 ended during active decoding without a saved edit. Each pass
reached its 766-second limit. Cancellation came from the benchmark clock.

## Ornith 1.5 9B

One creation and one repair produced [one 33-line file](ornith-second-date/create/game.py).
The [repair output](ornith-second-date/repair/game.py) was byte-for-byte identical.
The observed cost was **57m 47s of agent time**, or 822 final lines per 24
hours if this exact workload and outcome recurred continuously. This was a
partial solution. Neither pass delivered a fully passing game.

| Stage | Duration | What changed |
|---|---:|---|
| Creation through the saved draft | 12m 46s | Wrote all 33 lines. Passed 7/9 and got 6/8 BEST lines right. |
| Rest of creation | 32m 15s | No further source changes. The agent attempted shell tests using a mistyped directory and reached the original 45-minute limit. |
| Repair with own test report | 12m 46s | No source changes before the new deadline. Still 7/9. |

The creation file timestamp was 03:38:41 UTC, December 15, 2026, from a
03:25:55.835 UTC start. Original creation run 3ca6 used automatic routing
and encountered the [tool registry bug](../../spec/BUGS.md). Repair run
85c6 used direct routing. Both processes were stopped by the benchmark
clock. The program computes the translog formula correctly. Its loop counts
invalid guesses as turns and accepts extra fields.

Dividing by time to the saved draft alone gives about 3,722 lines per day.
Capping both passes at 766 seconds would give about 1,861. Both are
hypothetical. Neither is the observed 822-line daily pace.

## Conditions

The GTX 1050 Ti reported device loss when loading Ornith with eight GPU
layers. All three new models used llama.cpp CPU-only with four below-normal
priority threads, a 16,384-token context, 8,192 requested output tokens
and a 40-minute main request safety limit. A local Node HTTP preload
avoided the fetch header deadline and allowed up to 20 minutes for
auxiliary requests. It preserved each requested token cap. The benchmark deadline took
precedence. Ghost was paused for Ornith and back on the GPU for the Qwens.
The new downloads overlapped part of Ornith creation. These single trials
measure model plus harness behavior on this laptop.

The harness initially checks eight transcripts. All saved drafts were
rescored with the ninth negative-maximum case before the repair decision.
The cutoff rule uses complete transcripts, not correct final scores alone.
Zero of nine skips repair. The Qwens use direct routing and 766 seconds
per pass. A deadline can end an active model call. Scores describe the
last file saved to disk at that point.

## Where creation time went

Measured seconds from the local HTTP trace. The first column covers
completed requests with tools offered, including shell troubleshooting.
The second covers completed requests with no tools, including routing.
The remainder includes any unfinished request and supervisor overhead.

| Creation | Tool-enabled | Helpers | Remaining |
|---|---:|---:|---:|
| Ornith 1.5 9B | 2,106.6 | 373.8 | about 220 |
| Qwen2.5-Coder 7B | 382.4 | 102.2 | about 282 |
| Qwen3 4B Instruct 2507 | 284.9 | 152.2 | about 329 |
