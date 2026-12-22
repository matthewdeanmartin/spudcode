---
name: spudcode-providers
description: Use when changing model transport, endpoint validation, provider selection, response translation or usage accounting in SpudCode.
---

# Change a provider integration

Trace the full request with a fake endpoint before contacting a provider. Model discovery, chat completion, tool-call support and usage accounting are separate capabilities.

- For local inference follow `src/spud/model.js` into `src/spud/local-http.js`. Preserve numeric IPv4 loopback, explicit port and /v1 validation. Test invalid endpoints without making network calls.
- For hosted inference inspect `src/spud/router.js`, CI restrictions, model selection and pricing in `src/spud/projection.js`. Keep credentials on the host. Check that errors and recordings exclude authorization headers and credentials.
- Verify model list, empty results, unknown ID, a text reply, structured tool arguments, cancellation and malformed responses. Test a failed request without silent fallback to a different destination.
- Follow the selection through `ui/providers.js` and the installed server. Check saved session choice, project preference and independent benchmark selection. Preserve the public demo's offline behavior.

Run `node --test test/spud-provider.test.js test/spud-router.test.js` and `npm test`. Report fixture coverage separately from any explicitly authorized real requests. For selecting existing models consult the get-models skill. For UI changes read AGENTS.md.
