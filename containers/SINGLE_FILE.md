# Single-file coding controllers

Use `draft` to measure a single source-only answer and `guided` to permit
one replacement after a public failure. Both share the first prompt. A
guided run preserves the first answer, so use it for a paired comparison.
The CLI tool loop is a separate baseline.

An optional `guided-diff` mode applies the same budget and selection rule.
It presents the source with real line breaks and highlights the first
output mismatch. The original paired experiment used `guided`.

## Run

Build the [worker](README.md) first. Test without contacting a provider
using `node containers/smoke-single-file.js`. This runs a scripted loopback
model and real Python in Docker on an unrelated string reversal problem.

With a single llama.cpp model already serving a loopback endpoint, run

```powershell
$env:SMALLCODE_BASE_URL = 'http://127.0.0.1:8080/v1'
node containers/single-file.js draft --local
node containers/single-file.js guided --local
```

Each command starts a fresh experiment. The following command purchases
up to two requests per model through OpenRouter using OPENROUTER_API_KEY
from the host environment. Replace --ten with explicit supported model
IDs to select a subset.

```powershell
node containers/single-file.js guided --ten
```

The controller sends plain text to the chosen endpoint without tools.
The model cannot request host commands. Docker performs compilation,
public runs and hidden execution. Expected outputs stay on the host.
The host may send one public failure including untrusted stdout or a
compiler message to the chosen model. Avoid sensitive data in examples.
Local mode uses only the specified IPv4 loopback endpoint. Results are
JSON data. Never run saved source on the host.

## A new challenge

Supply a JSON file with a Python filename, a specification and two sets
of cases. Use exact stdout strings without the final newline. Each set
takes 1–12 distinct inputs with at most 4096 characters per field.

```json
{
  "filename": "reverse.py",
  "specification": "Read one line and print its characters in reverse order.",
  "examples": [{"input":"kite\n","expected":"etik"}],
  "hidden": [{"input":"abc123\n","expected":"321cba"}]
}
```

```powershell
node containers/single-file.js guided --task reverse.json --local
```

Only data is loaded from the task file. The default Second Date adapter
uses the existing independent transcript grader. Other languages need
an execution adapter and a worker image with the relevant runtime.
The package exports `singleFile({task, generate, execute, mode, save})`
for integrations. The caller supplies the isolated executor and passes
only the public task. Callbacks should honor the supplied AbortSignal.

## Decisions and measurement

The controller has **766 seconds total** from first generation through
selection, local or cloud. The repair inherits the remaining time. The
OpenRouter catalog lookup shares the clock. Docker preflight and offline
grading are separate. Historical tags through smallcode-repair-dag-v1
used an 8192-token output cap. The current source-only runner uses
[endpoint capacity](#generation-and-stop-reasons).
It accepts raw source or a single fenced file
up to 64 KiB. There is no retry on a truncated first answer. Obvious
conversational answers are rejected heuristically. The compiler handles
ambiguous text. A syntax failure is eligible for a guided replacement.

Only a failing draft gets a second request. The model sees its file and
the shortest failing public input with expected and actual output, or
the syntax diagnostic. An identical hash skips execution. Selection
requires gaining at least one public case while retaining every pass.
A failed repair keeps the checked draft. Hidden execution runs after
selection, once per distinct saved version, including rejected candidates.
The hidden results never control retries or selection.

Read the printed report directory with
`node bench/summarize-single-file.js <directory>`. A null score means
no graded submission. A numeric zero means a graded program failed all
cases. firstMs includes the first public verification in guided mode.
extraMs measures replacement work. wallMs includes offline grading.
Inspect failedAttempt, gradingError and reason for incomplete sessions.
The driver returns nonzero for failed requests or grading infrastructure
errors. A completed low score alone does not fail the command.

## Generation and stop reasons

Local requests omit the output cap and use the configured server defaults.
The runner never resizes the local context or changes GPU allocation.
For OpenRouter, the host requests the advertised output limit for the
pinned provider's normal route when the prompt clearly fits. It omits
the parameter if metadata is unavailable or the prompt is close to the
context limit. The server then decides the maximum. Route metadata is a
snapshot. A provider may enforce its own lower cap. The tool-using CLI
and its relay have separate policies.

OpenRouter streams are aborted at the deadline. No new inference starts
after it. Upstream cancellation and billing depend on provider support.
The benchmark never archives private reasoning deltas. A missing usage
total remains unknown. Inspect each request in trace for these fields.

| Field | Meaning |
|---|---|
| capacity, max | Advertised route limits and the requested output maximum. Null max means omitted |
| input, output, reasoningTokens | Provider usage. A missing reasoning breakdown stays null |
| nonReasoningTokens | Output less reported reasoning, when available |
| promptBytes, visibleBytes, sourceBytes | UTF-8 sizes of submitted prompt, visible answer and normalized file |
| sourceTokens | Only recorded when visible text exactly equals saved source and the provider supplies the required breakdown |
| stopCause | Distinguishes a deadline, advertised output limit, apparent context exhaustion and unexplained length stop based on available counts |

`outcome.score` is null without a graded selection. A numeric zero means
a real selection passed no cases. A failed repair retains the checked
draft. A truncated visible file that passes extraction can receive an
offline `partialGrade` in a disposable container. Its score stays separate.
It cannot trigger a repair or become the chosen answer. No text is
fabricated to close an unfinished fence. The existing 64 KiB file limit
and isolated worker resource limits remain in force.

Use `node bench/managed-metrics.js PATH` on completed managed archives.
Compare meanDelivered and the number delivered alongside the aggregate
score. Missing output is not evidence of inability to solve the task.
