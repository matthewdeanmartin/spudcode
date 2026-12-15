# Second Date two-pass benchmark

Each model wrote its own Python game from the same specification. Each then
received its own file in a fresh SmallCode workspace. The time limit was
600 seconds per pass. All six SmallCode processes exited normally.

The creation suite originally checked eight transcripts. For this comparison
all six saved submissions were rescored on the same nine transcripts, adding
a game where every score falls below −1. Eight games reach the final BEST
line and one ends early. Times include agent work and exclude grading.

| Model and source | Create | Repair or review | Correct BEST lines | Seconds by pass |
|---|---:|---:|---:|---:|
| [Granite 4.1 3B Q3_K_S](granite-second-date/game.py) | 0/9 | [0/9](granite-second-date/review.py) | 7/8 → 0/8 | 476.1 + 335.4 |
| [Claude Haiku 5.5](haiku-second-date/game.py) | 9/9 | 9/9 | 8/8 → 8/8 | 11.2 + 11.6 |
| [GPT-6 Luna](luna-second-date/game.py) | 9/9 | 9/9 | 8/8 → 8/8 | 15.4 + 11.0 |

Granite ran locally through llama.cpp. Its [first draft](dating-code.md)
omitted per-turn scores, crashed on early EOF and mishandled negative maxima.
Its repair prompt summarized those three failures with examples. The returned
file nested the startup block inside main(), so every invocation printed nothing.

The OpenRouter models anthropic/claude-haiku-5.5 and openai/gpt-6-luna
reviewed their own passing submissions and left them byte-for-byte unchanged.
Neither had a failing case to repair. This single trial measures the whole
SmallCode setup on each endpoint. Timings include differences in serving
hardware and network latency.

### Qwen follow-up

[Qwen3.5 2B Q5_K_M](qwen35-second-date/game.py) ran alone on the GTX
1050 Ti with a 5,120-token context and thinking disabled. Only the trial
with Ghost's model recovery paused is counted. Qwen took 292.6 seconds
to create the game and 438.4 seconds to attempt a repair. Both scored
0/9 with zero correct BEST lines. The Python loop tried to unpack three
values from each pair returned by enumerate(). The game crashed before
it could score a valid guess.

The repair returned the same source byte for byte. The server logged a
4,680-token prompt followed by 440 generated tokens at the context limit.
The retry also hit the limit. This measures the model and harness together.
The harness now groups repeated exceptions in the repair prompt.

With grouped errors, Qwen retried its own repair using four low-priority
CPU threads and no GPU layers. The server peaked at 1,799 MiB of working
set. The run ended after 465.8 seconds with the same file and 0/9. The
server logged cancellation of the last response after 775 generated tokens.
SmallCode exited normally before the 600-second harness deadline.

| Qwen repair | Prompt tokens/s | Generated tokens/s |
|---|---:|---:|
| GTX 1050 Ti | 52.9–56.5 | 3.5–3.6 |
| Core i7-8750H, four threads | 17.6–20.7 | 5.8–6.8 |

These are observed rates for the read and edit requests, including the
last CPU progress sample. Prompt sizes differed, so this is an indicative
comparison. Granite was back on the GPU during the CPU trial.

[Repeat the two passes](../README.md#second-pass). The reusable repair suite
generates feedback automatically from each model's own test results. The
Granite pilot used a manually summarized report before that feature was added.
