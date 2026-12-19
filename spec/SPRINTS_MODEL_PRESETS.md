# Model presets and tuning

Open **Settings → Providers** and connect the model. Use **Settings → Harness** to see the recommendation, check compatibility, customize a preset or start a search. Settings stay on this machine. Diagnostic sharing is a separate project.

## Pair 1 · Presets and selection

**Sprint 1.** Keep the existing local profile store. Read legacy records as version 1. Schema 2 stores immutable history and current records. Restoring an earlier version creates a new revision. Bundled defaults live in [recommendations.json](../src/spud/recommendations.json). Bump the entry's version when its behavior changes. Select Customize a copy to change one locally.

**Sprint 2.** Resolve a project pin before a model preference, a bundled recommendation, the existing family rule and startup defaults. Exact preferences include provider, model ID and local endpoint. An explicit project editing mode overrides the preset. A separately selected sampling profile overrides the preset's sampling. Ordinary harness profiles keep sampling separate unless explicitly enabled.

Bundled choices are provisional and cover only the exact cloud IDs in the catalog. [Historical trials](../bench/results/harness-trends.md) cover four apps and one observation per mode. Gemma uses whole files for compatibility. For local models, a server alias can hide quantization or context changes. Retune after changing the weights behind an alias.

## Pair 2 · Measurement and reproduction

**Sprint 3.** Session model events and suite recordings include effective tuning fields. Preset-backed runs include identity, origin and version. A guided benchmark with a starter can use a recommendation or choose its own harness and editing mode. Analytics groups recorded presets by origin. Search trials belong to a separate campaign.

**Sprint 4.** Compare matched tasks and graders at the same budget. Keep fixed settings as a control. Evaluate a shipped or personally tuned preset on fresh tasks before claiming general improvement. A manual edit in benchmark setup can override a preset's editing protocol. Check the recording's effective mode. Model-side whole files work on compatible browser projects and guided starter benchmarks. Other workflows still use tools.

## Pair 3 · Quick setup and authorization

**Sprint 5.** Check compatibility uses model discovery only. No completion is sent. A missing tools flag in the OpenRouter catalog suggests whole files. A local model list does not prove tool support. The user can accept the suggestion or keep the existing selection.

**Sprint 6.** Require explicit approval of time, API spending, provider and model before starting or resuming a benchmark search. A resume grants additional limits. Local mode assumes an unmetered loopback endpoint and requires zero API dollars. Avoid metered proxies. Closing the tab leaves the bounded job running. Pause aborts the current attempt. Restarting the server leaves interrupted jobs paused.

For OpenRouter, reserve the advertised context at the prompt rate and up to 4,096 output tokens at the completion rate before each sequential call. Set provider price filters and disable fallback. Refuse unbounded pricing, reconcile usage and stop on missing costs. An interrupted call keeps its reservation. These are application controls. The provider's invoice is authoritative. See [provider pricing filters](https://openrouter.ai/docs/guides/routing/provider-selection) and [key limits](https://learn.openrouter.ai/courses/first-request/create-an-api-key). Cancellation cannot undo an in-flight charge. Docker cleanup and final grading may finish after the deadline.

## Pair 4 · Optimization and validation

**Sprint 7.** Try four deliberately different seeds. Fit smoothed categorical distributions for the top third and remaining completed candidates. Pick the best ratio over the remaining discrete grid. This is a categorical tree-structured Parzen estimator with exhaustive acquisition scoring. Search editing protocol, command menu, batching, check interval, hints, temperature and top-p. Skip irrelevant tool dimensions for whole files. Local servers can ignore sampling settings.

**Sprint 8.** Each search spends two training tasks per candidate, then compares the top challenger with the standard baseline on two withheld tasks. Five, ten or twenty candidates yield 14, 24 or 44 attempts. Each attempt gets up to 180 seconds. The baseline uses tool defaults when advertised, otherwise whole files. Unknown local models start with tools. Unavailable or empty provider results cannot earn a recommendation. A tie favors the baseline. Quality sums passed checks. Balanced subtracts elapsed seconds divided by 180 and Fast subtracts elapsed seconds divided by 60. Only a held-out winner can be saved as a tuned preference, and only by user action. The search compares against its fixed baseline, so a win does not guarantee improvement over a previous personal preset.

## Windows development host

After HTTPS setup, run `./scripts/login-task.ps1` once as the intended user. It registers **SpudCode local workspace** at interactive sign-in with limited privileges. The task runs on battery, has no execution time limit and retries failures five times at one-minute intervals. It starts the loopback server without opening a browser or launching inference. Rerun the registration after moving the checkout or Node executable.

