# Help a user operate SpudCode

A frontier model can turn an ambiguous request into a small, checkable assignment. A local model can then implement it repeatedly where the data lives. This is useful when frontier access ends at deployment, local files must stay on site, or the user wants to see which tasks a smaller model can handle.

## Install the operator skill

Copy the directory `operator-skills/spudcode-operator` from the release into the external agent's skill directory. For Codex a project-local option is `.agents/skills/spudcode-operator/SKILL.md` in the user's project. Keep the operator skill separate from the SpudCode contributor skills. For a client without skill discovery, attach the file as instructions.

## Choose the division of work

| Situation | External assistant | Local operator or model |
| --- | --- | --- |
| Air-gapped workstation | Prepare [transfer steps](../offline.md), required runtime and a synthetic smoke test | Check the transfer, start the service and run the smoke test |
| Repeated maintenance | Specify the allowed paths, expected behavior and rollback criteria | Make the edit, inspect the diff and run checks |
| Model selection | Define one decision and comparable conditions | Run a [built-in comparison](../benchmarks.md) and review the recordings |
| Private project | Design examples with invented data | Exercise real data locally and return an approved summary |

## Example handoff

A user asks for a quantity discount calculator. Before generating code, resolve the threshold, units, rounding and bad inputs. Use cents to avoid an ambiguous currency result. Send this assignment to a **JavaScript function** project.

> Accept [quantity, unitCents] as two small integers. Reject negative values with -1. Charge full price below ten units. At ten or more units charge 90 percent of the total, rounded once to the nearest cent with halves up. Return integer cents from main(data) in app.js. Run the public checks.

Under **Edit as JSON**, paste these examples.

```json
[[[9,100],900],[[10,100],900],[[0,25],0],[[-1,100],-1]]
```

Keep the independent review outside the prompt. After submission try eleven units at five cents. The undiscounted total is 55 cents. The discounted value is 49.5, so expect 50. A result of 55 suggests rounding per item. Ask for the actual output before diagnosing it.

## Script a prepared workspace

```sh
node bin/spud.js --templates
node bin/spud.js --mode workspace --template python-cli --task "Add a CLI that doubles an integer. Include tests."
```

The second command sends a task to the configured model and prints the snapshot. Edit only cannot run the tests. For a prepared Docker machine use `--mode sandbox`. For a named project use `--name` on creation and `--open` to continue. Review [CLI behavior](../cli.md) before modifying saved work.

The custom function editor and benchmark picker are interactive. If you cannot operate them directly, supply the exact task, examples and steps. Never report an action as executed solely because you prepared the command.

## Close the loop

Request a small report with the release, model ID, runtime, changed files, observed checks and unresolved issues. Keep raw session exports on the approved side of the boundary. For a failed check, a synthetic reproducer often gives an external assistant enough information to refine the task.
