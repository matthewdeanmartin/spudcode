# Repair DAG · Second Date · December 15, 2026

The ten first drafts scored **38/90**. Seven repairs added **10 cases**.
The selected versions scored **48/90**, including three perfect solutions.
All runs used the [tagged controller](../../spec/REPAIR_DAG.md) at
`smallcode-repair-dag-v1` (87280f2). [Raw archive](repair-dag.json).

| Model | Draft | Candidate | Selected | Wall s | Output tokens |
|---|---:|---:|---:|---:|---:|
| Ministral 14B | 9 | Clean | 9 | 4.6 | 220 |
| Ministral 8B | 8 | 9 | 9 | 17.5 | 386 |
| Qwen3 14B | 8 | 9 | 9 | 63.0 | 4,416 |
| Qwen3.5 9B | 8 | Identical | 8 | 15.4 | 658 |
| Ternary Bonsai 2 9B | 0 | 8 | 8 | 108.7 | 11,792 |
| Qwen3 VL 8B | 3 | 3 | 3 | 9.0 | 466 |
| Gemma 3 12B | 1 | 1 | 1 | 11.8 | 422 |
| Ministral 3B | 1 | 4 | 1 | 15.2 | 265 |
| Granite 4.2 8B | Missing | — | Missing | 206.9 | 8,192 |
| Liquid LFM 3 1.7B | Missing | — | Missing | 23.5 | 8,192 |

Missing files count as zero for aggregate delivery. Granite and Liquid
exhausted the first output budget. All 17 HTTP requests returned 200.
The batch returned nonzero because of the two incomplete answers.
The API reported $0.006667, 5,880 input tokens and 35,009 output tokens.
Wall time of 475.64 seconds includes setup, inference, validation and
hidden grading. Requests took 417.09 seconds. Preflight took 14.14 seconds.
Worker CPU totaled 28.98 seconds. Peak container memory reached 163 MiB.
Other offline checks ran concurrently during part of the experiment.

## Selection and mid-tier results

* Three drafts scored 8/9. All three received a missing-line diagnosis
  with the matching next line preserved. Ministral 8B and Qwen3 14B
  repaired the defect. Qwen3.5 repeated the same normalized file.
  In the earlier three paired cohorts only one of seven such drafts
  reached 9/9. Offline replay correctly diagnosed all seven old drafts.
  This is a small comparison on one problem, with different draft hashes.
* Bonsai fixed a syntax error and supplied eight of the ten points gained.
  Qwen3 VL improved from two to four public checks while keeping 3/9
  hidden cases. Public behavior remains an imperfect proxy.
* Ministral 3B passed the same one of five public cases twice. The
  controller kept its draft. Independent grading later showed the
  rejected replacement improved from 1/9 to 4/9. Both scores are retained.
  The selector cannot use that information to choose a winner.

| Controller | Draft | Selected | Delivery | Generated tokens per selected pass |
|---|---:|---:|---:|---:|
| [Sprint 1 guided](managed.md) | 43 | 52 | 9/10 | 600 |
| [Sprint 3 steered](managed.md) | 36 | 45 | 9/10 | 930 |
| Repair DAG | 38 | 48 | 8/10 | 729 |

The first prompt, five public examples, nine hidden inputs, provider
pins and output ceiling matched Sprint 3. Public CLI checks now run as
parameterized pytest cases with independent host comparison. Private
grading takes place after selection in separate Docker runs. The dating
task has no named function contract, so live repairs replaced files.
Function repair was exercised separately on a module using a scripted
model. The benchmark does not establish a winner across themes.

## Reproduce

Build the core worker using [the managed instructions](../../containers/MANAGED.md).
The image used here was sha256:e49348ea4865893eeaddcc168a91492cd166fd9884aaec723c69971f3a8e79e4.
The following command buys one creation pass per model and at most one
same-model repair within each pass.

```
node containers/single-file.js dag --managed bench/second-date.toml --ten
```

Use these offline checks from the results checkout. The final command
requires both the core and automation images.

```
node bench/managed-metrics.js bench/results/repair-dag.json
node containers/smoke-dag.js
node containers/smoke-feedback.js
```

For the next theme, freeze the public examples, private suite and
ownership declarations before testing. Compare different repair prompts
on the same saved drafts to separate diagnosis quality from generation
variance.
