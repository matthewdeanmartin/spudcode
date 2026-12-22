# Epic · From a reusable starter to a private benchmark

Status — proposed. A payroll team should be able to reuse its own dashboard, compare models on a familiar problem and keep developing the best result. Starting a project directly remains a complete workflow.

## Ownership and versions

| Object | Owns |
| --- | --- |
| Project type | Supported runtime, file shape, allowed tools, viewer and export behavior supplied by SpudCode |
| Template revision | Starter files, defaults, instructions, examples and optional workflow choices compatible with one type |
| Project | Independent, editable copy pinned to a source revision at creation |
| Challenge revision | Template reference, task, public examples, private cases and scoring rubric |
| Benchmark definition | Challenge revisions, models, strategies, repetitions, ordering and budget |
| Attempt | One execution with frozen inputs, harness and model identity, session, outcome, cost and artifact |
| Candidate | A retained solution with provenance that a user can preview or continue in a project |

Use independent schema versions and immutable content hashes. Migrate supported old shapes on read. Refuse unknown major versions with actionable errors. A new template revision never rewrites a project, historical attempt or assignment. Meeting calculator belongs in the challenge library. A general form starter belongs in Projects.

## Six increments

1. **Template data contract.** Define a portable manifest and file bundle, type compatibility checks and a deterministic digest. Accept only relative project paths, reject traversal, links, collisions and unsupported capabilities. Keep runtime adapters, viewer selection and executable permissions under application control. Omit credentials, transcripts, private cases, machine paths and model account state.
2. **Save and reuse.** In Files, select starter files, preview the exact contents and save a named revision in My templates. Include project guidance and optional provider/model hints, workflow, checks and tool preferences. On creation resolve local availability and show substitutions before starting. Prove two payroll projects can diverge without changing their source.
3. **Manage and exchange.** Edit as a new revision, duplicate, archive, export and import with an explicit diff and trust review. Never run imported scripts on import. Recheck every file and instruction before sharing. Exercise an HTML payroll form and a CSV processor with synthetic data. Check import offline and absent runtimes.
4. **Author a challenge.** Pick a template revision, write a task and examples, supply independent holdouts and choose a supported grader. Run a known good and a deliberately wrong solution. Keep private inputs and expected answers outside model context and starter files. Use sandboxed evaluation, distinguish infrastructure failures from wrong answers and record graded evidence. Offer a single practice run.
5. **Benchmark.** Freeze a matrix of challenge, model, harness settings, DAG and repetitions. Show planned calls, spend estimate where known, budget and stop controls. Support best-of-three and cheap-first escalation with explicit stop conditions. Separate unavailable models and tool incompatibility from attempted failures. Compare correctness, latency, cost per success and reliability with counts and provenance. Keep custom datasets discoverable in Analytics.
6. **Use the winner.** Preview attempts side by side, attach candidates or fork one into an editable project and continue without rerunning the benchmark. Preserve the original. Apply the artifact review workflow from SECURITY_DAG.md before trusting exports. Record a customer journey from saved starter through challenge to continued project.

Acceptance includes ordinary projects without benchmarking, reproducible frozen inputs after starter edits, no holdout leakage in recordings, no implicit provider spend on import and no silent runtime changes. A future custom type requiring a new execution adapter is a separate engineering decision.
