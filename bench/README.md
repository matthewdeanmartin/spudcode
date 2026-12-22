# SpudCode agent benchmark

## Office browser challenges

The [advanced office suite](office/web/README.md) includes 50 JavaScript
functions and 50 three-file websites. Choose either office category in
**New benchmark**, or use `npm run bench:office -- list` to preview all
100 tasks offline. The [original 25 office tasks](office/README.md) retain
their separate six-case scoring.

## Local lottery picker

Run [lotto.js](lotto.js) against a local OpenAI-compatible server with
tool support. Use the ID returned by `GET /v1/models` and a new output path.
Install the browser dependencies described in [the setup guide](../docs/install.md).

```powershell
node bench/lotto.js http://127.0.0.1:8080/v1 my-model lotto.jsonl
node --test test/spud-lotto.test.js
```

The [lottery trials](results/lotto.md) use a fresh JavaScript function
project for each combination of three prompts and three sampling seeds.
The two chat messages share one project and conversation. Every project
includes the full task and the deterministic example `main(0) → []`.
The browser worker grades the final saved app.js independently of the
model's answer, public checks and stop reason. Each of 32 calls to main(6)
must return six strictly increasing integers in 1–49. At least two draws
must differ. This catches a fixed answer but cannot establish uniformity.

Each JSONL row contains the model ID, seed, prompts, responses, tool
events, usage, stop reasons, saved source and checks. Keep raw logs local.
Inspect errors and deadlines separately from ordinary text replies.

## Browser projects

The [paired trials](results/applet-trials.md) use the same Session class
as regular projects. The [catalog](../ui/applets.js) defines thirteen
task and target combinations. Every model gets one attempt with file
tools and public checks and one offering Bash as well, with order reversed
for alternate models. Each command below starts a **paid** OpenRouter
campaign for the 20 non-control candidates in [double-potato.json](double-potato.json).

| Command | Attempts |
| --- | ---: |
| `npm run bench:applets -- web` | 200 JS function projects |
| `npm run bench:applets -- python` | 200 Pyodide projects |
| `npm run bench:applets -- page` | 40 HTML forms |
| `npm run bench:applets -- wasm` | 40 WAT modules |

Use `npm run test:applets` for a local scripted browser test without
OpenRouter. Chrome or Edge must be installed. These runs are
independent of the retired CLI probes and shell ledger challenges.

Each campaign prints a directory under `.smallcode/benchmarks`. Keep raw
files private. Pass the five directory **names** as arguments to
`node bench/applet-review.js` to retry grading interrupted browser workers
and review old form contracts locally. It adds hash-bound review files.
`node bench/applet-report.js` accepts the same names and regenerates the
Markdown and JSON summary from a complete matrix. Neither command contacts
a provider. Do not publish the raw captures.

## Older results

[results](results/) keeps reports from every campaign, including retired Docker and terminal runs. Scores from different rubrics cannot be compared. [Instructions for the retired runners](../spec/archive/bench-history.md) are archived.
