# Artifact security in the quality DAG

**Design proposal · 17 December 2026**

A generated Python app might pass every example in a disposable directory
and then overwrite the user's original spreadsheet when run locally.
Check for that mistake at handoff. The [sandbox epic](DOCKER_FREE_SANDBOXES.md)
covers where commands execute while the agent works. This proposal extends
the [quality DAG](IDEA_DAG_01.md) for the files a user takes away.

## When to run

At proposed completion, freeze the candidate and its intended use. Run the
applicable checks once, alongside final functional verification. Offer the
same review on demand and before export when evidence is missing or stale.
Use the same policy for projects authored in Docker, a browser or a native
sandbox. Select checks by **destination**. A change from browser preview
to ordinary host Python changes the review even with identical source.

| Intended use | Review focus |
| --- | --- |
| Use in the browser | Unexpected remote requests, active content, misleading downloads and disclosure of user inputs |
| Download source | Accidental inclusion of keys, private examples, scratch data, generated launchers and setup instructions with surprising effects |
| Run with host Python, Node or a shell | Source review plus file modification scope, process launches, network calls, package hooks and behavior at import or startup |
| Run under a WASI runner | Package contents, declared runtime and requested filesystem, environment and network access against the chosen runner's actual policy |

A project can have several destinations. Include the source checks whenever
source is delivered. If the destination is unknown, report coverage for the
files alone. Never infer clearance for host execution.

## Graph

```mermaid
flowchart LR
  F[Frozen delivery files and destination] --> I[Inventory]
  I --> P[Private data and packaging]
  I --> E[Side effects and startup]
  I --> D[Dependencies and runtime rights]
  E --> B[Optional fixture run in sandbox]
  D --> B
  P --> R[Security review]
  E --> R
  D --> R
  B -. when configured .-> R
  R --> H[Delivery decision]
  T[Existing functional checks] --> H
```

The inventory lists the exact files to deliver, entry points, destination,
runtime, dependencies and any requested permissions. Inspect the final
package contents including generated wrappers. Reuse source evidence when
inputs agree. Run static branches independently even if tests fail or a
runtime is unavailable. An export packager adding a file changes the
inventory. Never scan one tree and deliver another.

Use trusted template adapters for deterministic checks first. A model
review can explain a finding or suggest a narrower edit, but cannot mark
a missing scan passed. Keep graph definitions and policy outside the
editable project. Optional behavioral checks use a disposable target,
synthetic inputs and canaries. Never launch the artifact on the actual
host to determine whether it is safe to launch there.

## Findings worth a user's time

| Example mistake | Check and useful feedback |
| --- | --- |
| A CSV converter opens its input for writing before reading | Identify the shared path and source line. Suggest a new output filename. Compare fixture input hashes before and after. |
| A script clears the working directory to remove temporary output | Identify wildcard or recursive deletion and the assumed cwd. Suggest a dedicated scratch directory. Run only in a disposable fixture tree. |
| A bot leaves an API token in an example or bundles real customer rows | Identify the file and field without reproducing the value in chat, logs or the report. Exclude it and recheck the package. |
| A generated app calls a public example endpoint with pasted text | Show the destination and which input can leave. Distinguish a requested integration from unexplained traffic. |
| A README or install hook fetches a package or launches a command | Report the exact file, trigger and required privileges. Do not run setup as part of static inspection. |
| An applet expects access to the entire home directory | Compare requested rights with the actual task and runner grants. Suggest explicit input and output instead. |

A file-writing app is allowed to write files. Compare effects with what
the user asked for and what the destination permits. Distinguish a
confirmed effect from a pattern that needs review. State blind spots such
as dynamic imports or unexamined dependencies. A clean fixture run only
covers the inputs exercised.

## Evidence and decisions

- Key evidence by the frozen file digest, destination, runtime and rights,
  adapter version, policy and prerequisite fingerprints. Reuse the DAG's
  freshness rules. Changes, repairs, package rebuilds or target switches
  invalidate affected descendants. Discard late results for older versions.
- Record rule ID, file and line where known, observed or possible effect,
  affected data, remediation and coverage. Redact sensitive content before
  generating any model feedback. Keep private diagnostics local.
- Use the existing DAG states. Unavailable, blocked, cancelled or inconclusive
  checks remain visible. An empty inventory or unsupported language cannot
  yield a clean review. Mark inapplicable checks explicitly in the plan.
- Start with advisory review. Show **Tests passed · Security review has
  findings** when both are true. Let users inspect and download their work
  even if incomplete. A policy can make a check mandatory for a particular
  delivery claim. Missing mandatory evidence blocks that claim. Acknowledging
  a finding does not convert it to a pass.
- Present findings inline with errors visible and one Compact / Show all
  control. Offer repair and rerun on a new snapshot. A report never grants
  a tool permission, runs a host program or guarantees safety.

## Acceptance examples

1. A converter passes its example while changing the input fixture. The
   review identifies that change independently of the passing tests.
2. A read-only calculator passes the applicable checks. The report names
   the destination and coverage without certifying other runtimes.
3. Export adds a startup script after a clean source review. Packaging and
   side-effect checks run again before displaying the new result.
4. A browser project is exported for ordinary host Python. Browser evidence
   remains attached to the old destination. Missing host analysis is visible.
5. A synthetic token is detected and redacted from every report and model
   message. The model removes it. Only the repaired revision gets fresh evidence.
6. An unavailable scanner and a stopped run leave work recoverable. Neither
   produces a security pass or launches anything on the host.
