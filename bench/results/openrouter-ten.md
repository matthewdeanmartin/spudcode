# Second Date · Ten small models · December 15, 2026

One creation pass each, run serially in 191.955 seconds. The 71 OpenRouter
requests reported $0.01775511 in total. Nine models delivered a file,
four passed at least one transcript and two passed all nine. No timeouts
or provider errors. The [catalog](https://openrouter.ai/api/v1/models)
listed one IBM Granite ID at selection time.

| Model | Provider | Exact /9 | BEST /8 | First edit s | Agent s | Wall s | Tools | Requests | USD |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Ministral 8B 2512 | Mistral | 9 | 8 | 6.58 | 7.06 | 8.09 | 1 | 3 | .000836 |
| Liquid LFM 3 1.7B | Liquid | 9 | 8 | 17.57 | 26.10 | 27.12 | 7 | 10 | .004180 |
| Granite 4.2 8B | CoreWeave | 8 | 8 | 10.07 | 46.53 | 47.61 | 14 | 17 | .002806 |
| Ministral 14B 2512 | Mistral | 7 | 6 | 5.71 | 36.49 | 37.56 | 15 | 19 | .004643 |
| Qwen3 14B | DeepInfra | 0 | 8 | 16.81 | 21.31 | 22.29 | 1 | 4 | .001272 |
| Ternary Bonsai 2 9B | Darkbloom | 0 | 8 | 18.58 | 24.86 | 25.85 | 4 | 7 | .001197 |
| Ministral 3B 2512 | Mistral | 0 | 7 | 1.89 | 3.13 | 4.16 | 1 | 3 | .000517 |
| Qwen3.5 9B | PrimeIntellect | 0 | 0 | 4.54 | 6.38 | 7.53 | 1 | 3 | .000514 |
| Qwen3 VL 8B Instruct | Parasail | 0 | 0 | 6.18 | 6.80 | 7.81 | 1 | 3 | .001639 |
| Gemma 3 12B IT | DeepInfra | 0 | — | — | 3.48 | 3.94 | 0 | 2 | .000151 |

First edit is the first reported changed tool relative to CLI launch.
Wall includes container startup and grading. BEST checks the last line
independently on the eight full games. The ninth ends early. Gemma
submitted nothing and receives zero for delivery. Its raw process exit
was 0. The driver now flags missing submissions explicitly.

## What the traces show

Granite skipped a blank line instead of printing INVALID. After writing
it made 13 shell calls, two reporting errors, over the remaining 36.46
seconds of agent time. No second edit tool fired. Shell mutations are
unobserved. Its two length finishes were 64-token helpers. No tool-enabled
request in this cohort hit a length limit. The new recovery guard therefore
still has only scripted evidence here.

In the [earlier trial](openrouter-docker.md) Granite fixed the same edge
case late and reached 9/9. Ministral 8B moved from 7 to 9, Ministral 3B
from 6 to 0 and Qwen3.5 from 7 to 0. One observation per version cannot
separate sampling variance from harness effects.

Ministral 14B printed BEST before including the third turn in the maximum.
Qwen3 14B, Bonsai and Ministral 3B omitted per-turn scores. Qwen3.5 reused
coefficient c for candy, counted invalid lines and printed unrounded BEST.
Qwen3 VL called math without importing it and used unlogged nonlinear terms.

Start with [Sprints 1 and 2](../../spec/STALL_SPRINTS.md). A fresh public
example with a blank line, printed turn scores and a winning last guess
would expose several of these failures without requiring shell navigation.

## Reproduction

Use the [Docker instructions](../../containers/README.md) and
`node containers/openrouter.js --ten`. The [raw data](openrouter-ten.json)
preserves model IDs, requests, events, submitted source and checks. Source
is untrusted data. The worker image ID began with a9647d710e18.
The [prompt](../write-dating.js) requested write_file. The agent could
use multiple tools inside one pass. No repair round or hidden feedback.
Each provider was pinned. The worker had a 16,384-token context setting,
8,192-token relay output ceiling, 24 requests and 766 seconds. A separate
Docker worker ran the Python and the host compared the nine transcripts.
