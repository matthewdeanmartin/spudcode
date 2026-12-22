# Retired benchmark runners

Moved from the benchmark README. These runners used Docker or executed model code directly on the computer. Do not run them. Links and commands may be broken.

## Original suite

Open **Analytics → Harness history · four challenges → Harness trends**
for the [matched rerun](../../bench/results/harness-trends.md). The separate comparison
dataset uses the historical grading rules. Individual campaigns retain
the grades awarded by today's grader.

To run the ten historical OpenRouter models, start Docker and run these
two paid commands in order. Each schedules forty attempts.

```sh
node bench/router.js --suite --template --all
node bench/router.js --suite --template --whole-files --all
```

Supply the two printed directories to
`node scripts/harness-trends.cjs TOOLS_DIRECTORY WHOLE_FILES_DIRECTORY`.
This offline step grades submitted CLI files with v1 in Docker and writes
the comparison CSV and score-only JSON. It caches the first observation
for each saved submission because the generator can produce different
samples on each execution. The original recordings remain unchanged.

For one challenge, select **Guided with starter** in **New benchmark**.
Choose **Whole files** to send the current project each turn with no
model-facing tools. SpudCode applies the file batch, runs the public
checks and returns failures for another attempt. The private grader
runs only after the session ends.

Reader v3 keeps nine checks and strengthens bookmark reload. The grader saves
a page, then loads it from a different file with a different page size.
Pass `'v2'` or `'v1'` as the sixth argument to `bench/cli.grade` to replay
an earlier rubric. Password still uses v2. Compare scores within a rubric.

OpenRouter benchmark turns retry one gateway failure (502, 503 or 504),
including an error inside an HTTP 200 response. The existing investigation
rate-limit policy still applies. Retries share the original deadline.
A provider interruption leaves the recording available with a null score.
Any partial grade stays separate from scored results.

For a stateful CLI probe, use `run` with one script and up to five `steps`.
The steps share a disposable project and one 12-second budget. Each can
specify its own argv, stdin and expectation. The next tool call starts fresh.

```json
{
  "path": "main.py",
  "fixtures": {"a.txt": "alpha\nbeta\n", "b.txt": "gamma\ndelta\n"},
  "steps": [
    {"argv": ["a.txt", "--page", "2", "--size", "1", "--save", "home"], "expect": {"exit": 0}},
    {"argv": ["b.txt", "--load", "home", "--size", "1"], "expect": {"stdout": {"equals": "2: delta\n"}}}
  ]
}
```

[Two-app results](../../bench/results/spud-s9.md) cover tags spud-s7 and spud-s9.
Use npm run bench:agent for dating and npm run bench:kiosk for the blog.
To regenerate the metrics, run node bench/cohort-report.js with the three
private run directories in baseline kiosk, guided kiosk, guided dating order.
This prints JSON containing the metrics and table rows without replacing the published report.

Run npm run bench:kiosk for the localStorage blog cohort. The [public contract](../../bench/kiosk.js) specifies four files. Nine host comparisons cover the store. File delivery, submitted tests and a broken-store control are separate from the score. UI remains unverified until isolated human review. The [kiosk example](../docs/next/README.md) illustrates the intended behavior.

Build core and the grading image using the [setup instructions](../README.md).
On your own development machine put OPENROUTER or OPENROUTER_API_KEY in
the parent directory's .env file. Keep it outside this checkout. Never
configure a provider key in GitHub. CI skips before opening that file.

- npm run test:integration runs the ten-model cohort once, four slots.
- node bench/router.js ibm-granite/granite-4.2-8b runs one model.
- node test/e2e_smoke.js is a compatibility alias for that one-model smoke.

Paid runs send the benchmark task, tool schemas, generated code and tool
results to OpenRouter. There is no user workspace attached. The host
reads the key for HTTPS requests only. Docker executes model commands
and submitted programs. Results under .smallcode/benchmarks/spud-router-*
are private. Share only reviewed metrics like [sprint 6](../../bench/results/spud-s6.md).
A missing submission or transport failure sets a nonzero exit status.

## Historical SmallCode benchmarks

The following documents earlier experiments. Keep native commands inside
isolated workers. For new live tests use the entry points above.

## Which benchmark answers the product question?

Use the **Docker tool-enabled agent** as the primary benchmark for autonomous
coding. Keep the [source-only DAG](../../bench/results/capability-v1.md) as a separate
measure of implementation and repair from supplied evidence. Both runs are
useful. Comparing their scores cannot isolate the effect of tools. The
prompt, feedback, completion limits and control flow also changed.

The [earlier agent benchmark](../../bench/results/openrouter-ten.md) recorded 46
requested calls and 45 top-level tool events. Three of four shell users
passed at least one case, compared with one of five submitters without
shell events. One other model submitted nothing. Models chose their own
tools. Only one saved a memory, after its last edit. No explicit load was
recorded. Automatic memory injection needs separate instrumentation.

### Proposed next trial

1. Give the agent the task, a disposable workspace and a budget. Let it
   decide whether to read, search, run tests, inspect errors, edit or submit.
   Keep hidden checks outside the agent and all generated execution in Docker.
2. Use the same agent loop with one tool family withheld as the comparison.
   Hold the model, provider, budget, task, public checks and evaluator fixed.
   Repeat in varied order across themes. Track substitutes such as shell
   commands that read files or invoke tests.
3. Record tools offered by name, requests, refusals, execution results,
   parent and child calls, file changes and subsequent public checks.
   Report delivery, hidden scores, regressions, time and token usage.
4. Test memory across related tasks. Give one worker a previously saved
   convention and another a clean store. Track automatic retrieval and
   explicit loads separately. Check whether the next submission follows it.

This describes the next comparison. The existing DAG still requests only
source, and the old agent relay has its own limits. No benchmark command
or historical score was changed with this documentation.

See the [capability benchmark](../../bench/results/capability-v1.md) for the latest
ten-model run, the [repair DAG results](../../bench/results/repair-dag.md) for the
previous baseline and the [module example](../../bench/examples/double.toml) for
framework-level repair.

See [managed Sprint 1 and Sprint 3](../../bench/results/managed.md) for scores,
token costs, tags and cross-theme replay commands.

See the [tool-loop baseline](../../bench/results/openrouter-ten.md), [paired draft
and repair results](../../bench/results/single-file-ten.md), [new challenge
instructions](../containers/SINGLE_FILE.md) and [controller sprints](../spec/STALL_SPRINTS.md).

Run these to measure how well your model handles real coding tasks.

**Host safety** Native runs auto-approve tools and execute submitted
programs with your account's access. Temporary work directories do not
contain shell or Python effects. See the [audit and remaining risks](../spec/BUGS.md)
and the [opt-in worker prototype](../containers/README.md) for Second Date.
The worker passed a Docker integration check. The default CLI remains native.

See [local throughput](../../bench/results/local-throughput.md) for observed scores
and daily projections. To analyze archived files without calling a model or
running submitted Python, use `node bench/dating-loc.js create.json [repair.json]`.
The test count reflects the supplied archive. Historical creation runs
have eight checks and comparison tables rescore the same file on nine.

## Quick start

```bash
# Sanity check — 5 trivial tasks, ~30s
npm run bench:smoke

# Full polyglot suite — 19 tasks across Python/JS/TS/Shell/Markdown/JSON
npm run bench:polyglot

# Multi-step tool-use tasks — persistent shell, env vars, renames, etc.
npm run bench:tools

# List available suites
npm run bench:list
```

Results are saved to `.smallcode/benchmarks/<run-id>.json` and printed to stdout.

## Options

```bash
node bench/harness.js --suite polyglot-mini --timeout 120
node bench/harness.js --suite smoke --model my-model --base-url http://localhost:1234/v1
node bench/harness.js --suite tool-use --task fix-from-error   # single task
```

| Flag | Default | Description |
|---|---|---|
| `--suite` | `smoke` | Which suite to run |
| `--timeout` | `240` | Seconds per task before kill |
| `--model` | from `.env` | Override model name |
| `--base-url` | from `.env` | Override API base URL |
| `--task` | all | Run a single task by ID |
| `--list` | — | List suites and exit |

## Suites

**smoke** (5 tasks) — Basic sanity check. Should pass in ~30s on any capable model.

**polyglot-mini** (19 tasks) — Short exercises across Python, JavaScript, TypeScript,
Shell, Markdown, and JSON. Inspired by Aider's Polyglot benchmark. No toolchain
required — all verify steps are file-content checks.

**tool-use** (10 tasks) — Multi-step tasks that exercise the persistent shell
(env vars across calls, cd + write), multi-file edits, and JSON config updates.

### Second Date

The `dating` suite tests whether SmallCode can write a Python terminal game
from scratch. It gives the model a single short specification in an empty
workspace. No starter code, sample answers or test files are provided.

With Python 3 on PATH (`python` on Windows, `python3` elsewhere) and one model
served by local llama.cpp, run this in PowerShell.

```powershell
$url = 'http://127.0.0.1:18800/v1'
$model = (Invoke-RestMethod "$url/models").data[0].id
node bench/harness.js --suite dating --model $model --base-url $url --timeout 600
```

The model must implement `game.py`. The first line supplies five preference
coefficients. A player tries three mixes of flowers and candy, with eight
credits per guess. The game reports a translog score after each valid guess
and the best score at the end. See [the prompt](../../bench/write-dating.js).

The [verifier](../../bench/check-dating.js) runs the submission in eight separate Python
processes and compares their transcripts with independently computed answers.
It checks linear, quadratic and interaction terms, negative scores, invalid
input, turn limits and early EOF. Each process has three seconds. This runs
model-generated code locally with your permissions. Use an isolated machine
for untrusted models. The run JSON preserves the submission in
`results[0].details.source` and individual transcripts in `results[0].details.checks`.
All eight checks must pass. Check `timedOut` separately for agent completion.

#### Second pass

Use the creation run JSON printed by the first command. Keep the same
`$model` and `$url`. Only use trusted run files because this will execute
their embedded Python code.

```powershell
$creation = '.smallcode/benchmarks/<creation-run-id>.json'
node bench/harness.js --suite dating-repair --from-run $creation --model $model --base-url $url --timeout 600
```

The harness checks the model ID, loads that model's own first draft into a
fresh workspace and grades it again with one extra case where every score is
below −1. It supplies failing transcripts to the model. Repeated crashes
with the same error and source line share one example and a count to save
context. All nine transcripts remain in the report. If all nine pass,
the model reviews its draft and can leave it unchanged. The second run records
the creation run ID, before score, final code and nine new transcripts.

For OpenRouter, set `OPENROUTER_API_KEY` in the process environment and use
`$url = 'https://openrouter.ai/api/v1'` with an explicit model ID for both passes.

### Playing Second Date

The separate `--suite dating-play` measures gift selection. SmallCode sees
nine past gift bundles and four people's log joy scores.
It writes one `gifts.json` with a final choice of flowers, candy and books
for each person. Each gift costs one credit, with eight credits per person.
The task measures preference inference and file writing. The agent can use
code to solve it, but only the choices are graded.

The game uses a translog function of quantities shifted by one so zero gifts
are allowed. Linear and squared log terms are shared. Only pair interactions
vary. The scorer checks all 165 legal bundles per person. Each round earns
100 × exp(chosen log joy − optimal log joy), or zero for an invalid choice.
The console shows the mean and number of optima. A pass requires all four.
See `results[0].details.rounds` in the run JSON for choices and optima.
Check `timedOut` separately because the harness can grade a file left by a
terminated process. These are fixed cases, so use fresh sessions for comparisons.

## Baselines

See `results/` for recorded baseline runs. Contribute your own by running the
benchmark and opening a PR with your results added to the table.
