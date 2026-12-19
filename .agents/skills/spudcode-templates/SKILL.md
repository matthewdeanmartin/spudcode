---
name: spudcode-templates
description: Use when adding or changing a built-in SpudCode template, starter files, runtime contract or project picker entry.
---

# Extend a project type

Choose a neighboring working type in the same runtime. Keep the identifier stable across the catalog, project creation, persistence, reload and checks.

## Docker template

- Inspect `src/spud/catalog.js` and the matching directory under `templates/`. Define entry point, required paths, test location, stack, syntax check and test command. Keep commands host-defined. Confirm the managed image already supplies every dependency.
- Check `src/spud/profiles.js` for execution support. Add `skills/spud-<id>/SKILL.md` with a short template-specific hint. Toolbox construction reads this file even when teaching is off.
- Inspect `src/spud/project-types.js` for labels and availability. Exercise a clean starter, missing required file, wrong behavior with passing smoke checks and a corrected implementation with a meaningful assertion.

## Browser project

Trace the type from `src/spud/project-types.js` into `ui/applets.js`. Check the editable paths, signature, starter and example format together. Test preview, public checks, download and reopening. A website loading successfully only proves startup.

## Verify

Run `node bin/spud.js --templates`, `node --test test/spud-catalog.test.js test/spud-guidance.test.js` and related browser or Docker checks. Follow the interface rule for picker changes. Refresh the matching authoring guide, generated capability inventory and installed handbook. Check that old projects still reopen.
