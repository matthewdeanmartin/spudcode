---
name: spud-browser
description: Guidance for browser in SpudCode.
---
Keep DOM wiring in src/main.mjs. Export pure logic from src modules. From test/*.test.mjs import ../src/... with extensions. Use node:test with fake dependencies. Link controls to actions in index.html.
