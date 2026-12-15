# Managed jobs

## Repair DAG

Use `dag` for a one-draft, one-correction maximum. Rebuild core and
automation after switching tags. The Docker worker carries the Python
inspector, pytest plugin and parameterized public transcript checks.
The host verifies the public outcomes and freezes the chosen source
before hidden grading. Neither a failed runner nor unavailable Docker
causes a fallback to host execution.

```
node containers/managed.js build core
node containers/managed.js build automation
node containers/smoke-dag.js
node containers/smoke-feedback.js
node containers/single-file.js dag --managed bench/second-date.toml --local
node containers/single-file.js dag --managed bench/examples/double-profile.toml --task bench/examples/double.toml --local
```

For a paid comparison substitute --ten for --local. The [graph](../spec/REPAIR_DAG.md)
selects a single failure and may include one short passing control.
Use **input** and **expected** strings for command-line programs. For
modules use one **unit** string per fixture, containing a complete test
for the pinned runner. Do not mix the two forms. Use the actual result
on the left of pytest equality assertions and the expected value on the
right. Native report formats differ. Bats can report the failing command
even when the test did not print both values. SQLite uses exact ordered
rows. See [the example](../bench/examples/double.toml).

To allow function-level repair set **symbol** on the Python task and
its relevant public unit fixtures. The first response is a whole module.
After at least one passing check, failures localized to that symbol can
request a replacement definition. The inspector accepts one undecorated
top-level function with matching name and signature. It preserves the
rest of the draft. For unspecified or ambiguous ownership the graph
asks for a whole file. The dating task owns a single script.

The public checks run in Docker, including any fixture code. Keep
private tests in the hidden set. Inspect attempts[].check.cases for
the normalized diagnoses, events for transitions and environment.metrics
for worker resource usage. Use `node bench/managed-metrics.js PATH`
to analyze a completed archive without inference or execution.

Use Docker Desktop in Linux container mode on x86-64. Run npm ci on
the host. The following commands build and lock the managed core image,
check the environment offline and run the existing task on llama.cpp.

```
node containers/managed.js build core
node containers/managed.js check bench/second-date.toml
node containers/smoke-managed.js
node containers/single-file.js guided --managed bench/second-date.toml --local
```

Use SMALLCODE_BASE_URL for a loopback llama.cpp server. Replace --local
with --ten for a paid OpenRouter cohort using OPENROUTER_API_KEY.
For a different challenge insert --task task.json after the TOML path.
Use the [single-file format](SINGLE_FILE.md). Match the filename and
list one short check ID per public example in order. Hidden checks stay
outside the model prompt. SQL uses a schema and seed script as input,
one ordered query as the submission and compact JSON arrays per row.

The only manifest keys are version, profile, entry and checks. One owned
file keeps model edits small. Unknown keys block a run. Language and
fixture checks happen before generation. The recipe hash keys the local
image ID lock under .smallcode/benchmarks/images. Keep the image and lock
for exact reruns. Rebuilding may change transitive OS packages. Results
include the image ID and per-container cgroup CPU and peak memory.
Preflight runs outside the reported agent time. Existing non-managed
commands remain available.

## Six profiles

Build core first, then run `node containers/managed.js build automation`
for PowerShell. The derivative lock includes the exact core image ID.
Use `node containers/check-templates.js` for the six starter modules,
`node containers/smoke-managed.js` for CLI checks and
`node containers/smoke-limits.js` for timeouts and read-only checks.
Python uses pytest assertions. The other test conventions are node:test,
Minitest, Bats, Pester and SQLite result fixtures. See [public templates](templates.js)
for the module and its separate harness code. The test harness owns the
HTTP app, dispatch or argument parsing. A model can implement the small
function in isolation.

For one local source file run
`node containers/managed.js verify project.toml source.py fixtures.toml`.
Each fixture table key must match a check ID. Supply either input and
expected strings or one unit test program. Keep one target per table.

```toml
# project.toml
version = 1
profile = "python"
entry = "service.py"
checks = ["greeting"]
```

```toml
# fixtures.toml
[greeting]
unit = '''
from service import greet
def test_name():
    assert greet("Ada") == "Hi Ada"
'''
```

Supported suffixes are python .py, javascript .mjs, ruby .rb, bash .sh,
powershell .ps1 and sqlite .sql. Bash has Debian coreutils, grep, sed
and awk. Shell fixtures must be Linux compatible. Each check is a
disposable worker. Use stdin fixtures for generated CLI tasks and
unit fixtures for module verification. Keep test IDs and templates
short. The model never needs a test command or a package manifest.

## Steering and local integration

`node containers/single-file.js steered --managed bench/second-date.toml --ten`
buys the ten-model Sprint 3 experiment. Use guided on the Sprint 1 tag.
Use --local instead of --ten for a local model. With --task you can supply
the same fields in TOML or JSON. Use TOML arrays of tables for examples
and hidden. A focused repair sees one diagnostic and the source, with
the first output mismatch when available. The checker runs that case
first, then restores the original case order for regression selection.
The parser permits prose around one complete fenced answer. A cutoff or
ambiguous answer never runs. No fallback or extra model is involved.

Build core, then run `node containers/managed.js build web` and
`node --test containers/web.test.cjs`. The fixture exercises local
Wrangler, Hono and D1 on container loopback. A fresh container drops the
database. No cloud deployment occurs. The Chromium test requires working
browser sandbox support inside the locked worker. It reports a skip if
unavailable. Do not treat a skipped browser test as a verified UI.

The isolated CLI tests use one file per task. Application templates are
small integration fixtures, not full project generators. SQLite fixtures
use an in-memory schema and seed per test. Full migration management,
production deployments and arbitrary repository builds are out of scope.

To reproduce a benchmark check out its tag in a separate worktree,
build the image there and reuse the same flags. All inference is
single-shot with at most one guided correction. No deployment occurs.
