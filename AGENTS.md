# Interface rule

Use at most three disclosure widgets (expandos, including HTML details/summary) per screen, including nested ones. Reserve them for secondary information most people can skip. Never hide each event, file or message behind its own click. For long views, provide one Compact / Show all control and keep errors visible.

## USWDS and Storybook

For interface work, read [.agents/skills/spudcode-uswds/SKILL.md](.agents/skills/spudcode-uswds/SKILL.md). Reuse the production controls in `ui/components.js` and keep their examples in `storybook/stories/` current. Register new components and page renderers in `storybook/inventory.js` with a story that runs production code. Use `make storybook` to explore and `make design-check` to verify coverage, accessibility, visuals and routes. See [component coverage](spec/COMPONENT_COVERAGE.md) for how to review style or direct-control exceptions. Keep browser alert, confirm and prompt calls out of the app.

## Contributor guides

Read the relevant `SKILL.md` under `.agents/skills/` when changing the shared loop (spudcode-core), project types (spudcode-templates), built-in graders (spudcode-challenges), model transport (spudcode-providers) or offline documentation (spudcode-release). See [agent roles](docs/agents/overview.md). For user projects, the external operator skill lives in `operator-skills/spudcode-operator`. In-session models use the short procedures under `skills/spud-*`.

Run `npm run build:handbook` after changing published guides or the capability catalog. Commit the refreshed archive and `llms.txt`. Build Pages separately after the handbook build finishes.
