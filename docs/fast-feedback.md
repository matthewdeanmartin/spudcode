# Faster iteration and background jobs

## Connect OpenRouter

Local inference is the default. SpudCode checks the process environment, the checkout's `.env`, then `../.env`. Each setting uses the first available value. Choose either `OPENROUTER_API_KEY` or the older `OPENROUTER` name. Keep this file private. Restart the installed app after editing it.

```dotenv
OPENROUTER_API_KEY=replace-with-your-key
SPUD_OPENROUTER_MODEL=mistralai/ministral-3b-2512
SPUD_GRANITE_TPS=5.07
```

Only the key is required for browser use. The model and calibration are optional. In **Settings → Providers** choose OpenRouter, filter the tool-capable models, select one and choose **Connect provider**. You can also select the provider beside a task or in the new benchmark form. Confirm a change in Workspace before sending a prompt. Benchmarks use a separate selection. The public demo never connects to a cloud model.

OpenRouter requests can incur charges. The server sends prompts, recent conversation history, file content requested by tools and tool output to external providers. Only use projects approved for that boundary. Code execution and grading stay in the local sandbox for the selected project type. The app sends the key only with authenticated requests to the fixed OpenRouter endpoint. Automatic configuration never starts cloud inference by itself. Real cloud requests are disabled in CI.

For an explicit CLI selection, use a model ID from the catalog or set the model in your environment.

```sh
npm run cli -- --provider openrouter --model mistralai/ministral-3b-2512
```

## Read the Granite estimate

The estimate replaces time waiting for OpenRouter with the time to produce the same number of output tokens on Granite. It keeps the measured time spent on tools, checks and other work. During a task the figure covers completed calls so far. At completion the viewer shows actual and estimated times side by side. Missing usage leaves the estimate unavailable.

The initial effective rate comes from a Granite 4.1 3B Q3_K_S run with 1,892 output tokens in 373.32 seconds of model requests. Its 3.714 seconds of other work brought the total to 377.034 seconds. To calibrate your machine, divide total output tokens by total model request seconds across representative runs. Enter the result under OpenRouter settings or set `SPUD_GRANITE_TPS`. Effective throughput includes prompt processing and transport.

Different models can use different tokenizers, thinking budgets, tools and numbers of retries. This comparison holds the trajectory constant. It cannot predict whether Granite would solve the task, or how many turns it would need.

## Run in the background

Use a named Docker or edit-only project. Browser projects currently run in the active page, so keep that page open through completion. [Watch a Docker job](./tour.md#job).

1. Open a named project and choose a session. For a temporary workspace, use **Save to project** first.
2. Select a provider and enter a task. Select **Run in background** and wait for the Jobs page.
3. Close the browser and terminal. Keep the computer awake and keep Docker or your local model server running if the task uses them.
4. Launch SpudCode again. **Jobs** shows running and past work. Use **View session** for a snapshot, **Cancel job** to stop or **Open project** to continue after completion. The snapshot shows the saved conversation including later follow-ups.

The worker owns the project while it runs. Other workspaces must reopen the saved version before making changes. A job runs a single bounded task with the normal session limits, including a 766-second deadline. Its workflow, adaptive batching, guidance and model selection travel with it. The worker reads credentials from the environment or configuration. Job records under `~/.spudcode/projects/.jobs` are private. A process crash or reboot interrupts the task. Reopen the last saved checkpoint and inspect earlier work before retrying.

```sh
npm run cli -- --open "Lunch menu" --provider openrouter --model mistralai/ministral-3b-2512 --background --task "Add a lunch route and test it"
npm run cli -- --jobs
```

Command-line tasks may appear in shell history. Use the browser for sensitive prompts.

## How adaptive batching works

A model can still request several tools at once. When a tool fails, a substantive automatic check fails or an attempted repair leaves previously failing files unchanged, the harness keeps safe read-only probes and skips the remaining edits, executions and memory updates in that reply. Each requested ID gets a result. The next reply can reconsider the plan and request the skipped actions again.

Skipped calls appear separately in the timeline and run map. They do not count as executed tools or consume execution slots. Disable **Settings → Guidance → Adaptive tool batching** for a workspace comparison. To compare entire processes, set the environment variable `SPUD_BATCH_MODE=all` before launch.
