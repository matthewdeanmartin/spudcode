# Faster iteration and background jobs

## Connect OpenRouter

Local inference is the default. In **Settings → Providers**, choose **Set up OpenRouter**. Choose **Sign in with OpenRouter** and open the sign-in link. Confirm your requested spending cap on OpenRouter. Return to SpudCode within three minutes to finish. SpudCode uses [OpenRouter OAuth with PKCE](https://openrouter.ai/docs/guides/overview/auth/oauth) and a temporary localhost callback. If callbacks are blocked, paste an existing key instead.

By default the new key lasts for this server session. To keep it, check **Save in the system keychain** before signing in or pasting. **Test connection** validates the key and shows reported usage and the [per-key limit](https://openrouter.ai/docs/api_reference/limits). This limit can differ from your account balance. **Forget credentials** removes the local saved key. [Revoke old keys on OpenRouter](https://openrouter.ai/settings/keys) separately.

For managed installations, the environment variable `OPENROUTER_API_KEY` takes priority on startup. Next comes the system keychain, then legacy values from `.env` in the checkout and its parent. The older name `OPENROUTER` also works. Remove old file entries after moving to the keychain. Never include keys in projects or transfer folders. Optional environment settings are shown below.

```dotenv
OPENROUTER_API_KEY=replace-with-your-key
SPUD_OPENROUTER_MODEL=mistralai/ministral-3b-2512
SPUD_GRANITE_TPS=5.07
```

Only the key is required for browser use. The model and calibration are optional. In **Settings → Providers** choose OpenRouter, filter the tool-capable models, select one and choose **Connect provider**. You can also select the provider beside a task or in the new benchmark form. Confirm a change in Workspace before sending a prompt. Benchmarks use a separate selection. The public demo never connects to a cloud model.

OpenRouter requests can incur charges. The server sends prompts, recent conversation history, file content requested by tools and tool output to external providers. Only use projects approved for that boundary. Code execution and grading stay in the local sandbox for the selected project type. The app sends the key only with authenticated requests to the fixed OpenRouter endpoint. Automatic configuration never starts cloud inference by itself. Real cloud requests are disabled in CI.

## Read the Granite estimate

The estimate replaces time waiting for OpenRouter with the time to produce the same number of output tokens on Granite. It keeps the measured time spent on tools, checks and other work. During a task the figure covers completed calls so far. At completion the viewer shows actual and estimated times side by side. Missing usage leaves the estimate unavailable.

The initial effective rate comes from a Granite 4.1 3B Q3_K_S run with 1,892 output tokens in 373.32 seconds of model requests. Its 3.714 seconds of other work brought the total to 377.034 seconds. To calibrate your machine, divide total output tokens by total model request seconds across representative runs. Enter the result under OpenRouter settings or set `SPUD_GRANITE_TPS`. Effective throughput includes prompt processing and transport.

Different models can use different tokenizers, thinking budgets, tools and numbers of retries. This comparison holds the trajectory constant. It cannot predict whether Granite would solve the task, or how many turns it would need.

## Run in the background

Keep the workspace tab open during generation. Closing the tab can interrupt the current attempt.

## How adaptive batching works

A model can still request several tools at once. When a tool fails, a substantive automatic check fails or an attempted repair leaves previously failing files unchanged, the harness keeps safe read-only probes and skips the remaining edits, executions and memory updates in that reply. Each requested ID gets a result. The next reply can reconsider the plan and request the skipped actions again.

Skipped calls appear separately in the timeline and run map. They do not count as executed tools or consume execution slots. Disable **Settings → Guidance → Adaptive tool batching** for a workspace comparison. To compare entire processes, set the environment variable `SPUD_BATCH_MODE=all` before launch.
