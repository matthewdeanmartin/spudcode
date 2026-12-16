# SpudCode · six delivery checkpoints

Small local models should decide which evidence to gather, what code to
write and how to check it. The host enforces scope, budgets and isolation.
The first product target is a small multi-file project or script on an
ordinary laptop. Keep Node as the backend. No hosted inference fallback.

## 1 · Establish provenance and a baseline

Import selected source, tests, language assets and Docker benchmark
drivers from SmallCode 51d0cf2. Preserve both MIT notices, original
benchmark records and their provenance. Keep the upstream reference
checkout untouched. Exclude credentials, runtime state, plugin examples,
release artifacts, old installers, alternative .ms app and generated TS
duplicates. Run the inherited unit suite and verify archived scores.
Tag the baseline. Treat historical programs as data.

## 2 · Reduce the installation and retire fullscreen

Remove BoneScript tools, prompts and compiler. Drop Express, optional
SQLite/MCP packages, terminal renderer and runtime styling dependencies.
Keep the classic interface and the tool-enabled benchmark reference.
Retain working MarrowScript JavaScript helpers. Check the dependency
tree, regression suite and an isolated tool-loop smoke run. No automatic
cloud escalation. Keep benchmark provider selection explicit.

## 3 · Extract sessions and make tool use legible

Split the interdependent CLI functions by responsibility. Give the new
product one controller shared by a readline client and a later browser
client. Emit ordered tool, model, diagnostic and stop events. Handle
cancellation, sanitize display text and expose skill names, repeated
calls and execution errors. Default to draft with no execution until the
sandbox is wired. Test with scripted model replies, including failures.

## 4 · Provide isolated profiles and scaffolds

Make Docker the default execution boundary, with explicit draft and
restricted workspace alternatives. No automatic downgrade to native
execution. Keep inference outside. Check runtime availability without
asking a model. Support Python, Node/HTML/CSS, Ruby, Bash, PowerShell
and SQLite. Supply conventional starter files and tests. Exclude Lua.
Test workers and templates on Docker Desktop. No model access to Docker,
host credentials or the network.

## 5 · Give the agent choices and local recovery

Offer exploration, bounded edits, checks, execution and completion. Let
the agent decide its next action. Distinguish duplicate requests from
a slow response. Preserve successful edits and evidence on a local
handoff. Opt in to another loopback model only, including a manual
single-GPU swap. Keep MCP out of the default context. Verify agent
tool choices on the existing dating challenge, separate from the
source-only DAG. Record failure, time, usage and delivery separately.

## 6 · Present, verify and distribute

Ship an offline Vue client with the classic client sharing execution
events. Avoid a second agent loop. Protect loopback controls and keep
workspace authority on the host. Verify a browser workflow, cancellation,
diagnostics, regression suite, installation and benchmark replays.
Document limitations, release steps and the supported stacks. Commit
each sprint without co-authors and tag tested revisions. No remote push.

See [sprints 24–28](SPRINTS_24_28.md) for local browser access, session layout, provider discovery, test-first coding and benchmark evidence.
