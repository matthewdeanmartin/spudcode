# Second Date · Paired draft and guided repair · December 15, 2026

**Guided repair gained one hidden case across ten models.** The first
drafts delivered 36/90, guided selection delivered 37/90 and the earlier
[tool loop](openrouter-ten.md) delivered 33/90. Missing submissions count
as zero in these delivery totals. Only the draft and guided results share
the same initial answer. The tool loop was a separate sample.

| Model | Tools baseline /9 | Draft /9 | Selected /9 | First check s | Extra s | Wall s | Decision |
|---|---:|---:|---:|---:|---:|---:|---|
| Granite 4.2 8B | 8 | 9 | 9 | 69.37 | 0 | 69.89 | All public checks passed |
| Ministral 14B | 7 | 8 | 9 | 3.37 | 2.85 | 7.37 | Replaced |
| Ministral 8B | 9 | 8 | 8 | 2.26 | 2.87 | 6.29 | Replaced |
| Qwen3 14B | 0 | 8 | 8 | 38.60 | 2.17 | 41.37 | Identical |
| Qwen3.5 9B | 0 | 1 | 1 | 1.76 | 1.13 | 3.49 | Identical |
| Qwen3 VL 8B | 0 | 1 | 1 | 2.84 | 2.07 | 5.82 | Identical |
| Gemma 3 12B | Missing | 1 | 1 | 4.09 | 2.55 | 7.30 | Identical |
| Ministral 3B | 0 | 0 | 0 | 1.77 | 1.67 | 4.61 | No public gain |
| Liquid LFM 3 1.7B | 9 | Missing | Missing | 28.39 | 0 | 28.39 | Output limit |
| Ternary Bonsai 2 9B | 0 | Missing | Missing | 86.16 | 0 | 86.16 | Output limit |

First check includes generation, compilation and public checks, or time
to a failed response. Extra measures the replacement request and any
new public checks. Wall includes separate hidden grading of all distinct
files. Standalone draft mode skips public cases. Its exact standalone
wall time was not measured. All ten serial runs totaled 260.693 seconds
including 15.311 seconds for repair and verification. The ten first
requests cost $0.005091 and seven replacements cost $0.000883.
Together they cost $0.005974 versus $0.017755 for the earlier loop.
The paired run was 68.74 seconds slower despite dropping from 71 to
17 requests. The two capped requests alone took 114.55 seconds.

## What changed

- Granite solved the task in one request. The provider counted 5,831
  output tokens. There were no model-directed shell operations.
- Ministral 14B fixed malformed input. Ministral 8B improved from three
  to four public passes but still missed one INVALID line in a hidden
  transcript. Public gains do not guarantee hidden gains.
- Four replacements matched the original normalized source hash. The
  runner skipped duplicate execution. A fifth replacement changed the
  file without gaining a public pass. Only two replacements were accepted.
- Liquid and Bonsai hit 8,192 tokens. Both replies were rejected before
  execution. The batch returned nonzero as designed for incomplete
  answers. All ten sessions have recorded outcomes and all 17 requests
  returned HTTP 200.

## Protocol and reproducibility

[Run instructions](../../containers/SINGLE_FILE.md) and
[archived replies, checks and timings](single-file-ten.json).
Use `node bench/summarize-single-file.js bench/results/single-file-ten.json`
to read results offline. Generated code is untrusted data.

The command was `node containers/single-file.js guided --ten`. The same
model/provider pairs from the baseline received the same task specification
with a source-only instruction. No classifier, tool menu or external model
assisted generation. Direct requests used provider context defaults and an
8,192-token output ceiling. Each model had 766 seconds through selection.
Docker image cdda3fac1baf compiled and ran submissions. Five independent
[public fixtures](../second-date-contract.js) were frozen before inference.
One failing public example could trigger one same-model replacement. Only
strict public improvements preserving every pass were eligible. All nine
hidden transcripts were evaluated after selection. Offline Docker replay
reproduced every decision and score.

This is one paired observation per model. Keep the prompt and policy
fixed across a new theme before choosing defaults. The optional
guided-diff prompt was added after these observations and has only
offline test coverage.
