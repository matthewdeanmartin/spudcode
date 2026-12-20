# Getting started

Already installed? Open **Projects → New project** and [try the interactive form](./install.md#start-with-a-browser-project).

[Open the public demo](https://matthewdeanmartin.github.io/spudcode/) for a practice run with no account, model or Docker. Choose **Try a file review → Open sample** to practice with Eliza. Try a file review or a reversible practice comment. No project code executes. The demo runs entirely in the browser using bundled data and Eliza.

[Install SpudCode and try your first project](./install.md) · [Browse the video walkthroughs](./tour.md)

## Run from a checkout

Use Node.js 22.13+ with npm. Run commands in the SpudCode directory. If you have Make, run `make` for shortcuts.

| Goal | Command | What happens |
| --- | --- | --- |
| Start with a small browser workspace | `make start` or `npm run start:web` | Install minimal packages and find or start a provider |
| Draft advice | `npm run draft` | Text only |
| Browse and edit | `npm run web:workspace` | Browser and in-memory tools |
| Edit in a terminal | `npm run cli:workspace` | Interactive project chooser |
| [Run browser projects](browser-projects.md) | `npm run web:browser` | JS, HTML forms, WebAssembly and Python in a browser tab |
| Choose an environment | `npm run web` or `make web` | Choose In browser, Docker or Edit only |
| Prepare Docker execution | `npm run setup` | Install locked packages and build Linux amd64 Docker images |
| Run Docker checks | `npm run web:docker` or `npm run cli` | Sandbox mode |

The start and web commands prepare their npm packages automatically. Docker is optional for browser projects. The web command opens your browser. Keep the printed fallback link private and stop the process with Ctrl+C when finished. Docker Desktop should be running in Linux container mode before setup. On Windows, make sure the Docker CLI is on PATH.

## Connect a model

Start a local OpenAI-compatible server with tool calling. SpudCode expects a numeric IPv4 loopback endpoint and defaults to `http://127.0.0.1:18800/v1`. Set `SPUD_ENDPOINT` or pass the address directly.

```sh
npm run cli -- --endpoint http://127.0.0.1:8080/v1
```

Use **Settings → Providers** to change the endpoint for this process. Choose the Ollama or llama.cpp preset and edit the port if necessary. Local endpoints use http://127.0.0.1:PORT/v1. For cloud inference, see [OpenRouter, Granite estimates and unattended jobs](./fast-feedback.md).

If the server lists one model, it is selected automatically. Otherwise use **Settings → Providers** or `/model`. SpudCode does not load weights. For one local handoff, pass `--fallback ID` and optionally `--secondary http://127.0.0.1:PORT/v1`. On one GPU you can swap models yourself and use `/resume`.

## First change

Choose Flask, name the project **Lunch menu** and ask “Add a GET /lunch route that returns today's soup as JSON. Add a test for the response.” Inspect the diff and run checks. Try [the project guide](./projects.md) or [watch the tour](./tour.md).

## Inspect a run

Use **Open viewer** in the workspace to trace a model reply from requested arguments to saved code and check results. [Explore the session viewer and offline exports](./sessions.md).

## Reconnecting locally

The web command opens your default browser. The base address opens **Home**, even when a project is active. Choose **Workspace** to continue, or bookmark a specific session link to open it directly. The launch link works once for two minutes. Keep it private. Reuse the clean address in other tabs of that profile while the server runs. If the cookie is missing, choose **Open connected tab** and retry. In headless environments use `npm run web -- --no-browser` and open the printed link. A restart creates a new address and credentials.

## Local models and benchmark history

Open **Settings → Providers**, choose a preset or enter a local OpenAI-compatible address, then connect. The installed Node process handles model requests at a fixed loopback address. No browser extension or CORS proxy is needed. Only HTTP on 127.0.0.1 with an explicit port and /v1 is accepted. The server must allow access without an API key.

**Benchmarks → New benchmark** has its own provider and model choices. Changing them leaves the workspace selection alone. The filters under **Benchmark history** use recorded model names even if those models have never been installed here. The public demo has only recorded runs.
