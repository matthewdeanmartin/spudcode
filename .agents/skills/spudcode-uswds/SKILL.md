---
name: spudcode-uswds
description: Build or review SpudCode screens, Storybook examples, dialogs, alerts, forms, toolbars, accordions and transcripts using the local USWDS components. Use for UI design decisions and accessibility checks in this repo.
---

# SpudCode interface decisions

Start with the user's task. Search Foundations → Inventory by source, component or story. Check Foundations → Exceptions for existing custom controls. Find the matching story in `storybook/stories/` and the production implementation in `ui/components.js` or `ui/new-project.js`. Run `make storybook` for an interactive example. Check the selected USWDS styles in `ui/uswds.scss` before relying on a class. The app uses the checked-in Vue runtime, local fonts and selected styles. It ships without USWDS JavaScript.

## Choose a control

- Link to a destination. Use `button(label, handler, disabled, variant)` for an action. Keep the main action easy to find. Put related controls in a wrapping `toolPanel`. Give submit buttons an explicit type.
- Use a visible label and `formControl(tag, props, children)` for fields or `choice(label, value, items, change)` for a list. Use the variables in `ui/tokens.css` for shared styles. Associate hints and errors with the field. Preserve entered values after validation fails. Check a long model name and a narrow viewport.
- Use `feedback(message)` beside a failed action. Give a concrete next step. Use the info, warning or success variant for polite status. Avoid repeated live announcements in streamed transcripts. Keep private data out of stories.
- Reserve `await SpudUI.decide(...)` for a short decision or title entry. Cancellation returns null. Focus the safe choice for destructive actions. Use `modal()` for a small choice of actions. Name each dialog. Check Escape, focus containment, focus return and draft preservation. Keep multi-step work on a page.
- For a long transcript, use one `density(full)` Compact / Show all group. Keep errors, outcomes and necessary controls in view. A list of events or files should be scannable without opening each row.

## Decide whether to collapse

If most people need the information, show it under a heading. Short content rarely repays the cost of a click. An accordion helps when a user needs one part of a large reference or space is tight. Give it a specific label. Leave room between the full-width button and controls inside.

Use `disclosure(title, children, {level, key})`. Match the heading level to the page. Use a stable key for each item. Verify unique target IDs, aria-controls, aria-expanded and hidden state agree after Space and Enter. Count the complete rendered screen including nested widgets. SpudCode caps disclosures at three per screen in AGENTS.md. This count is local policy.

## Check the change

- Map each new production component or page in `storybook/inventory.js` to a story that executes it. Exercise deferred interactions in `storybook/check.mjs`. Use fictional data. Run `make design-check` for source coverage, narrow layout, screenshots, axe, keyboard and route checks. Review [the coverage guide](../../../spec/COMPONENT_COVERAGE.md) before changing a baseline. Lower the corresponding limit in `storybook/exceptions.json` when removing a special case. Test the actual route too. Verify visible focus, zoom, high contrast and announcements with assistive technology when available. Record what you could verify.
- Run the relevant browser checks in `scripts/`. Update affected customer journeys in `scripts/demos/` when interactions change.
- For new USWDS components inspect the corresponding Twig, stories, Sass and tests in `../uswds/packages/usa-*/src/` when available. The pinned commit and refresh procedure are in `ui/vendor/uswds/README.md`. Keep new assets local and check the installed app, Studio and Pages subpath. Leave root runtime dependencies unchanged for gallery-only work.

Consult [accordions](https://designsystem.digital.gov/components/accordion/), [alerts](https://designsystem.digital.gov/components/alert/), [modals](https://designsystem.digital.gov/components/modal/), [buttons](https://designsystem.digital.gov/components/button/) and [text input](https://designsystem.digital.gov/components/text-input/) for the upstream guidance. See [the app audit](../../../spec/USWDS.md) for local exceptions and follow-up work.
