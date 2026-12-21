---
name: spudcode-templates
description: Use when adding or changing a built-in SpudCode template, starter files, runtime contract or project picker entry.
---

# Extend a project type

Choose a neighboring working type in the same runtime. Keep the identifier stable across the catalog, project creation, persistence, reload and checks.

## Browser project

Trace the type from `src/spud/project-types.js` into `ui/applets.js`. Check the editable paths, signature, starter and example format together. Test preview, public checks, download and reopening. A website loading successfully only proves startup.

## Verify

Run `node scripts/web-migration.cjs`, `node --test test/spud-catalog.test.js test/spud-guidance.test.js` and related browser checks. Follow the interface rule for picker changes. Refresh the matching authoring guide, generated capability inventory and installed handbook. Check that old projects still reopen.
