# Getting started

Already installed? Open **Projects → New project** and [try the interactive form](./install.md#start-with-a-browser-project).

[Open the public demo](https://matthewdeanmartin.github.io/spudcode/demo.html) for a practice run with no account or model. Choose **Try a file review → Open sample** to practice with Eliza. Try a file review or a reversible practice comment. Practice files never execute. To try a finished app, choose **Try the website** on the first recording. The sample blog runs in an isolated preview. The demo runs entirely in the browser using bundled data and Eliza.

[Install SpudCode and try your first project](./install.md) · [Browse the video walkthroughs](./tour.md)

## Run from a checkout

Use Node.js 22.13+ with npm. Run commands in the SpudCode directory. If you have Make, run `make` for shortcuts.

Run `npm run web` for the full browser workspace. Keep the sign-in link private. Keep the tab open during generation. Stop the local workspace with Ctrl+C when you finish.

## Connect a model

In Settings → Providers, choose a configured local model, llama.cpp or Ollama. Use the port printed by the inference server. The chat interface and inference server can use different ports. Choose an endpoint that supports tool calls or select whole-file editing where available. For an isolated computer, stage [offline dependencies](./offline.md) first.

## First change

Open Benchmark Studio. The starting task doubles a number. Enter a project name, check the examples, and select **Open in new project**. Ask the model to implement the saved task and run the public checks. Inspect the changes in Files. For a different first project, try the [browser guide](./browser-projects.md).

## Inspect a run

Use **Open viewer** in the workspace to trace a model reply from requested arguments to saved code and check results. [Explore the session viewer and offline exports](./sessions.md).

## Reconnecting locally

The web command opens your default browser. The base address opens **Home**, even when a project is active. Choose **Workspace** to continue, or bookmark a specific session link to open it directly. The launch link works once for two minutes. Keep it private. Reuse the clean address in other tabs of that profile while the server runs. If the cookie is missing, choose **Open connected tab** and retry. In headless environments use `npm run web -- --no-browser` and open the printed link. A restart creates a new address and credentials.

## Local models and benchmark history

Open **Settings → Providers**, choose a preset or enter a local OpenAI-compatible address, then connect. The installed Node process handles model requests at a fixed loopback address. No browser extension or CORS proxy is needed. Only HTTP on 127.0.0.1 with an explicit port and /v1 is accepted. The server must allow access without an API key.

**Benchmarks → New Benchmark Run** has its own provider and model choices. Changing them leaves the workspace selection alone. The filters under **Benchmark Runs** use recorded model names even if those models have never been installed here. The public demo has only recorded runs.
