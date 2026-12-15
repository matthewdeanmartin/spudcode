# Second Date capability benchmark · December 15, 2026

**Nine submissions, 48/90 overall.** The [previous run](repair-dag.md)
also scored 48/90 with eight submissions. Granite and Liquid added 18
cases. Qwen3 14B lost nine to a provider failure. The seven models
that delivered in both runs went from 39/63 to 30/63, with drops for
Ministral 8B and Qwen3 VL. One sample per model with simultaneous
prompt and budget changes cannot establish a causal effect.

| Model | Previous selected | Draft | Selected | Wall s | Output tokens |
|---|---:|---:|---:|---:|---:|
| Granite 4.2 8B | Missing | 9 | 9 | 68.2 | 8,558 |
| Liquid LFM 3 1.7B | Missing | 9 | 9 | 14.8 | 4,246 |
| Ministral 14B | 9 | 3 | 9 | 7.7 | 278 |
| Qwen3.5 9B | 8 | 8 | 8 | 5.7 | 510 |
| Ternary Bonsai 2 9B | 8 | 3 | 8 | 144.8 | 13,245 |
| Ministral 8B | 9 | 3 | 3 | 8.0 | 290 |
| Ministral 3B | 1 | 1 | 1 | 7.4 | 292 |
| Gemma 3 12B | 1 | 1 | 1 | 11.0 | 400 |
| Qwen3 VL 8B | 3 | 0 | 0 | 10.3 | 350 |
| Qwen3 14B | 9 | Missing | Missing | 180.9 | Unknown |

Drafts scored 37/90. Seven repairs added 11 cases. Missing submissions
contribute nothing to the aggregate and are excluded from the delivered
mean of 5.33/9. Qwen3 VL produced a genuine graded zero. Qwen3 14B's
DeepInfra stream returned an error after 180.2 seconds with no visible
answer or usage. The batch exited nonzero. No job reached the deadline.

Granite used 8,309 reasoning tokens and 249 other output tokens. The old
cap would have cut off this successful generation. Liquid still had an
8,192-token provider ceiling and finished with 3,986 reasoning tokens
and 260 other output tokens. Its earlier failure remains inconclusive.

Across nine matched first requests, input fell from 1,831 to 1,740
tokens (5.0%). The 16 requests with usage reported 5,142 input tokens,
28,169 output tokens including 25,137 reasoning tokens, and $0.004913
in charges. These are incomplete totals. Summed wall time was 458.8
seconds across all ten jobs. [Raw archive](capability-v1.json).

## What changed

The single-file controller removes the fixed 8,192-token response budget.
It requests the pinned endpoint's advertised maximum when the prompt
clearly fits. Otherwise it leaves the limit to the server, as it does for
local llama.cpp. Server defaults and context limits still apply. The
brief asks for source alone and skips redundant check identifiers.
Repairs get compact public feedback and the file to replace.

Local and cloud jobs share a **766-second** deadline per model for
generation, public checks and at most one same-model repair. Preflight
and offline grading are separate. A deadline disconnects the stream.
[Upstream cancellation and billing](https://openrouter.ai/docs/api_reference/streaming#stream-cancellation)
depend on the provider. A recoverable incomplete file can earn a
diagnostic partial grade only. No reasoning text is archived.

## Replay

Use `smallcode-capability-v1` (8a6bb4b) for the controller and
`smallcode-repair-dag-v1` (87280f2) for the baseline. Both used
the same ten pinned model/provider pairs, Docker image, public examples
and nine hidden cases. Hidden scores never steer selection. Wall times
include preflight and hidden grading.

With Docker ready and OpenRouter credentials configured, the paid run is

```
node containers/single-file.js dag --managed bench/second-date.toml --ten
```

From the results checkout, compare the saved runs offline with

```
node bench/managed-metrics.js bench/results/repair-dag.json bench/results/capability-v1.json
```
