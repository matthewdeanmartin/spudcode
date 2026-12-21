# Micro skills for small models

A micro skill is a short body in a normal `SKILL.md` file. It gives a model one procedure at the moment it is useful. For a model below 8B parameters, begin with one targeted hint. Model size alone cannot predict how well the hint will work.

## Pick a size

| Guide | Approximate target | Delivery |
| --- | --- | --- |
| Micro | 30–100 tokens | One skill body, without metadata |
| Compact | 200–500 tokens | Operating guide assembled from the active environment |
| Contributor | Up to several thousand tokens when needed | An external agent reads the matching repository skill |

These are writing targets. Token counts vary by tokenizer. The release checks micro body length in bytes. The handbook and combined text are reference material for selective reading.

## Request a guide

In a browser project with tools enabled, call `use_skill` with a name from the schema. For example, use `{"name":"handoff"}` when another model will finish a blocked task.

| Name | When to request it |
| --- | --- |
| `operating` | Identify available tools, required files and verification limits |
| `debugging` | Locate the first failed assertion |
| `patch` | Recover from a missing or ambiguous exact match |
| `checks` | Choose ordinary and boundary inputs |
| `tdd` | Plan a failing behavioral test before a repair |
| `handoff` | Summarize observed evidence and gaps |
| `javascript`, `typescript`, `python` | Check a calculation, module contract or worker function |
| `queries`, `documents` | Check SQL rows or independently reopen a document |

In a project’s Instructions tab, import a folder or ZIP containing SKILL.md with a name and description in YAML front matter. Review it before saving. LITE.md supplies the short version. Without it, Lite requests show a fallback notice and the full text. Put optional text in references/. Attached scripts and assets stay inert. The package is limited to 32 files and 64 KiB. Avoid private content because active guides and requested references can reach the selected model.

A guide cannot enable execution in Edit only. Browser applets use their own tool menu and brief. Investigate filters the menu. If the skill tool is absent, follow the supplied brief. An operator can paste the relevant short body into project instructions where supported.

## Write a micro skill

Use a verb, one decision and an observable stop condition. Prefer a specific tool argument over a general essay. For example, “Read the file again. Copy exact text without line numbers. Include one neighboring line if the match repeats.”

For a built-in guide, keep the name and description in frontmatter. Place the procedure in `skills/spud-<name>/SKILL.md`. Register callable names in `src/spud/skills.js`. Template guides use the template ID and the teaching setting. They are separate from the callable menu. Avoid private data and provider-specific instructions.

Run the guidance tests and rebuild the handbook. Check that the stripped text is self-contained, fits its budget and suggests only available actions. There is no automatic distillation or skill ranking in this release.
