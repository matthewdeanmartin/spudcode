# SpudCode design principles

SpudCode helps someone with a modest laptop and a local model finish a
small, well-understood piece of software. A useful result might be a script
that archives a folder, a three-route internal app backed by SQLite, or a
fix for a failing test in a small project. Those jobs deserve first-class
support even when the machine is offline.

## Choose the work we optimize for

Start with a known stack, a concrete outcome and a way to check it.
Describe what should happen with sample input, including one awkward case.
The user should be able to describe a bug without knowing which file or
line caused it.

A one-line fix can require understanding a thousand files. Finding that
line in an unfamiliar repository is outside our benchmark target. We
won't spend the small-model budget on whole-repository indexing or broad
refactors. If the user can isolate a small reproducer, that reproducer is
a good SpudCode task.

## Make small models useful

- Supply conventional starter files, a known runtime and one test path per
  stack. Prefer short modules with explicit inputs and outputs. Aim to fit
  a module and its tests into the model's context together.
- Give the model room to choose its next action. It can inspect, edit,
  test and revise. The harness supplies concise evidence and detects
  repeated failures. Keep the solution out of the instructions.
- Keep inference local during normal use. Hand off to another configured
  local model when appropriate. A stalled task never authorizes sending
  private code to a cloud provider.
- Keep executable work in disposable workers. Without Docker, offer
  planning and in-memory editing. Let the user inspect and export results.

## Treat size as a workload question

Today [Project.write](src/spud/project.js) accepts 32 flat files, 64 KiB
per file and 512 KiB for the serialized project. These are initial resource
guards. We haven't established that the 33rd file hurts model performance.

Each execution copies a snapshot into a new worker. The model sees a file
list and selected content. Snapshot size affects copying cost. The code,
history and diagnostic output needed together determine context pressure.
Splitting a long file into six testable modules may help even though the
file count increases.

**Planned policy.** Tune defaults separately for each supported stack.
Show the measured size, the limit reached and the user's options. Let the
user adjust project budgets explicitly. Keep worker isolation and execution
limits independent. An override expands what a person can try without
expanding what we promise to benchmark. Never silently drop a file to fit.

## Require a browser demonstration

Every user-facing capability needs a browser demonstration. Give people a
small sample they can inspect, change and reset. Show what the model saw,
what it attempted and which checks actually ran. Label recorded sessions
and live inference clearly. Explain which steps require the installed app.

## Decide what earns a place

Measure correct delivery on varied small tasks, including fresh problems
the harness hasn't been tuned against. Track missing submissions, failed
checks, tool use, context, time and cost separately. Use OpenRouter for
explicit real-model experiments and fixtures in CI. Cloud scores inform
harness development. They cannot establish laptop speed, memory fit or
reliability with quantized weights.

See the [roadmap](spec/ROADMAP.md) for implementation and acceptance checks.
