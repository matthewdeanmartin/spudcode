# Granite 4.0 H Tiny on Second Date

SmallCode 1.6.0 used the local Granite 4.0 H Tiny Q4_K_M GGUF (7B-A1B).
The [submitted game](game.py) ran without a Python error on every transcript.
The second pass returned exactly the same file.

| Pass | All transcript checks | Correct BEST lines | Time | Tool calls |
|---|---:|---:|---:|---:|
| Create from scratch | 0/9 | 2/8 | 688.0 s | 4 |
| Repair own file | 0/9 | 2/8 | 376.3 s | 1 |

The initial creation suite scored 0/8 and 1/7 BEST lines. Rescoring on the
same nine scenarios as the repair adds one correct BEST line. The model
fixed two Python quoting errors during creation. It used logarithms in
the linear terms but raw quantities for the squares and interaction. For
four flowers and four candies with only an interaction coefficient of
1.7, it printed 27.200 instead of 4.403. It prefixed scores with x=,
accepted a fourth guess and printed BEST even after early EOF.

## Response limits

The server used one 16,384-token slot with unlimited server prediction
length. SmallCode requested up to 8,192 generated tokens per coding call.
The local HTTP trace used Node HTTP to avoid a shorter fetch deadline.
Request and pass deadlines were 2,400 and 2,700 seconds respectively.
All 11 coding calls finished with tool_calls or stop. The largest total
was 4,457 tokens. Neither pass timed out. The repair's final response
ended with stop and the file was unchanged.

Two preliminary task classifier attempts on creation hit SmallCode's
separate three-second deadline. The benchmark trace allowed auxiliary
requests up to 1,200 seconds on repair. The classifier then finished
normally. The model download overlapped part of the repair.

## Hardware selection

With Ghost's recovery lock held and its resident model unloaded, llama-bench
ran two repetitions of 256 prompt and 64 generation tokens, four CPU threads,
512 batch, 128 microbatch and flash attention enabled. Times from these
short measurements are separate from the functional benchmark.

| Placement | Prompt tokens/s | Generated tokens/s | Peak working set MiB | Sampled GPU MiB |
|---|---:|---:|---:|---:|
| CPU only | 33.35 | 8.32 | 7,127 | No offload |
| 14 layers on GTX 1050 Ti | 15.32 | 6.79 | 4,272 | 1,500 |
| Experts on CPU, other layers on GPU | 14.42 | 6.87 | 4,066 | 714 |

CPU-only won both measurements. The game ran on four low-priority CPU
threads with Ghost restored to the GPU. The game server peaked at 8,042 MiB
working set, including mapped files. This exceeds the earlier 4 GiB RAM target.

[Other model runs](../dating-two-pass.md) · [Local Bench comparison](../local-coding-models.md)
