# Second Date on two managed checkpoints · 15 December 2026

**Keep guided as the baseline for the next theme.** Both managed policies
gained nine hidden cases over their own drafts. The first-draft difference
accounts for the entire seven-point difference in selected totals. This
is one sample per model per checkpoint. Even identical first prompts
produced very different drafts. The experiment cannot establish that
one repair policy is better.

| Model | Sprint 1 draft → selected | Seconds | Sprint 3 draft → selected | Seconds |
|---|---:|---:|---:|---:|
| Qwen3.5 9B | 8 → 8 | 4.4 | 0 → 0 | 9.2 |
| Ministral 3B | 0 → 0 | 5.8 | 0 → 0 | 51.7 |
| Ministral 8B | 8 → 8 | 6.1 | 8 → 8 | 11.3 |
| Granite 4.2 8B | missing | 65.0 | 9 → 9 | 201.0 |
| Liquid LFM 3 1.7B | 9 → 9 | 27.8 | missing | 27.2 |
| Ternary Bonsai 2 9B | 9 → 9 | 113.8 | 1 → 9 | 116.3 |
| Qwen3 VL 8B | 1 → 1 | 10.1 | 0 → 1 | 7.0 |
| Gemma 3 12B | 1 → 1 | 18.8 | 1 → 1 | 10.7 |
| Qwen3 14B | 0 → 9 | 109.8 | 8 → 8 | 197.8 |
| Ministral 14B | 7 → 7 | 10.0 | 9 → 9 | 4.7 |
| **Total /90** | **43 → 52** | **371.7** | **36 → 45** | **637.1** |

Missing submissions count as zero for aggregate delivery. Both cohorts
returned nonzero because one first response hit its 8192-token ceiling.
Sprint 1 also rejected three wrapped repairs. All 34 HTTP requests returned
200. Each cohort produced nine files and three perfect selected solutions.
The timing sums preflight and wall time for each serial job including
offline grading. It excludes image builds. Development and Docker builds
overlapped some jobs, so treat timings as observations under load.

| Measurement | Sprint 1 | Sprint 3 |
|---|---:|---:|
| Inference requests | 17 | 17 |
| Model environment discovery calls | 0 | 0 |
| Prompt tokens | 5,971 | 5,485 |
| Generated tokens | 31,189 | 41,836 |
| Generated tokens per passed case | 600 | 930 |
| Provider time | 312.0 s | 551.3 s |
| Worker preflight time | 21.2 s | 15.3 s |
| Worker CPU incl. preflight | 30.9 s | 62.5 s |
| Highest container memory peak | 36 MiB | 128 MiB |
| Reported USD | 0.006367 | 0.008044 |

First prompts were identical and consumed 2,029 input tokens in each
cohort. Shorter total input did not control generation cost. Provider
output includes any billed reasoning. Two slow first responses explain
much of the timing variation. The [legacy loop](openrouter-ten.md) scored
33/90 with 71 requests and the [earlier guided run](single-file-ten.md)
scored 37/90 with 17. Those are historical comparisons, not paired trials.

## Findings

* Sprint 1 Qwen3 14B improved from 0 to 9. Sprint 3 rejected that model's
  replacement on a public regression. Offline grading confirmed that it
  would have dropped the 8/9 draft to 0/9.
* Sprint 3 Bonsai and Qwen3 VL gained eight cases and one case respectively.
  Three replacements repeated the draft. Sprint 3 Ministral 14B solved
  the task with 221 generated tokens and one request.
* Granite returned 8,041 output tokens on its successful Sprint 3 request.
  Liquid hit the length cap. Checkpoint effects are confounded with
  provider sampling and latency.
* Sprint 3 Ministral 3B caught both EOF and exit exceptions and kept
  looping. The five public and nine private executions timed out.
  This one job consumed 44.9 worker CPU seconds. See [observations](../../spec/BUGS.md).
* [Replaying](../../containers/replay-fences.js) the three wrapped Sprint 1
  repairs offline recovered a 7 → 9 for Ministral 14B. The other selected
  scores remained 0 and 8. These replay scores are excluded from the table.

## Checkpoints and reruns

| Tag | Commit | Comparison |
|---|---|---|
| smallcode-managed-base | 3a43e8f | Pre-sprint fork baseline |
| smallcode-managed-s1 | dd0ac1c | [Guided records](managed-s1.json) |
| smallcode-managed-s2 | 81ce373 | Six-profile verification only. Python prompts unchanged |
| smallcode-managed-s3 | 78ab14e | [Steered records](managed-s3.json) |

Use separate Git worktrees for the two tags. Install host dependencies
with npm ci in each. Follow [the build and lock procedure](../../containers/MANAGED.md).
Preserve the local lock and the image ID recorded in each result if exact
image reuse matters. A rebuild can resolve different transitive packages.
Use the same model/provider pairs. These commands purchase inference.

```
# smallcode-managed-s1
node containers/single-file.js guided --managed bench/second-date.toml --ten
# smallcode-managed-s3
node containers/single-file.js steered --managed bench/second-date.toml --ten
```

For a new theme replace the manifest path and insert --task challenge.json
before --ten. Use JSON for challenge data across both checkpoints and
TOML for both manifests. Sprint 3 can also read challenge data in TOML.
Freeze the specification, public check IDs and hidden inputs before either
run. Keep the same first prompt across controllers. The model sees only
the public task, then at most one counterexample. Selection requires a
strict public gain with all earlier passes retained. Grade hidden cases
only after selection.

From the results commit run the following offline checks. The scripted
reverse-text control passed on both original tagged checkouts. Each
changed a 0/1 draft to 1/1 without sending hidden data to the loopback
endpoint. This is a plumbing check, not evidence of generalization.

```
node bench/managed-metrics.js bench/results/managed-s1.json bench/results/managed-s3.json
node containers/smoke-checkpoint.js guided PATH_TO_S1
node containers/smoke-checkpoint.js steered PATH_TO_S3
node containers/replay-fences.js bench/results/managed-s1.json
```

The benchmark does not exercise the application unit frameworks and
cannot measure pytest versus unittest. Real Docker fixtures passed on
all six profiles. Local Hono and D1 passed, including a fresh worker
missing the migration. Chromium remained blocked by the sandbox check.
No cloud deployment was performed.
