# Local coding models for the 4 GiB GTX 1050 Ti

[Local Bench](https://local-bench.com/) snapshot from December 14, 2026.
The coding score averages 40 debugging, 40 generation and 40 refactoring
cases, giving each category equal weight. The memory measurements come
from Ollama on an RTX 3090 with a 4,864-token context. Our SmallCode
game uses llama.cpp, different tool prompts and potentially much longer
contexts. Treat these numbers as a shortlist for local testing.

| Model | Coding | Generate | Debug | Refactor | Peak MiB | Share beyond 4 GiB |
|---|---:|---:|---:|---:|---:|---:|
| Qwen2.5-Coder 7B | 77.6 | 90 | 57.5 | 85.3 | 5,033 | 19% |
| Granite 4.1 8B | 76.9 | 80 | 55 | 95.6 | 6,159 | 33% |
| Gemma 4 E4B | 73.4 | 82.5 | 42.5 | 95.3 | 4,962 | 17% |
| Ministral 3 8B | 72.7 | 67.5 | 60 | 90.6 | 6,817 | 40% |
| Qwen3 4B Instruct | 72.2 | 77.5 | 50 | 89.1 | 3,523 | 0% |
| Ornith 1.5 9B | 72.1 | 75 | 45 | 96.3 | 6,617 | 38% |
| Ornith 9B (original) | 70.0 | 67.5 | 52.5 | 90 | 5,688 | 28% |
| Granite 4.0 H Tiny (7B-A1B) | 67.7 | 77.5 | 45 | 80.6 | 4,547 | 10% |
| Granite 4.1 3B | 65.5 | 72.5 | 37.5 | 86.6 | 2,821 | 0% |
| Ministral 3 3B | 55.0 | 40 | 47.5 | 77.5 | 3,837 | 0% |
| Qwen3.5 2B | 43.4 | 42.5 | 35 | 52.8 | 3,255 | 0% |

The last column is max(0, peak − 4,096) / peak. It assumes Ghost is
unloaded. Actual layer placement, context, driver allocations and host RAM
must be measured locally. Earlier tests in [Ghost's notes](../../../ghost/models/README.md)
found that some nominally small models still failed to load fully on this GPU.

The listed quantization is Q4_K_M except Qwen3.5 2B at Q8_0. The local
SmallCode trials used Q3_K_S for Granite 4.1 3B and Q5_K_M for Qwen3.5 2B.
Haiku and Luna have no entries in this Ollama leaderboard.

Qwen2.5-Coder 7B is the strongest candidate here for writing code with a
30% spill budget. Ministral 3 8B is worth testing for debugging. [Ornith
1.5 9B](https://huggingface.co/ornith-ai/Ornith-1.5-9B-GGUF) scores highest
among these candidates for refactoring.
