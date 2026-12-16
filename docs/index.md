# Getting started

[Open the public demo](https://matthewdeanmartin.github.io/spudcode/) for a practice run with no account, model or Docker. Choose **Settings → Models → Eliza · 0B**, then create or open a project. Try a file review or a reversible practice comment. No project code executes. Browser AI is a separate optional experiment that may download a model.

## Run from a checkout

Use Node.js 22.13+ with npm. Run commands in the SpudCode directory. If you have Make, run `make` for shortcuts.

| Goal | Command | What happens |
| --- | --- | --- |
| Draft advice | `npm run draft` | Text only |
| Browse and edit | `npm run web:workspace` | Browser and in-memory tools |
| Edit in a terminal | `npm run cli:workspace` | Interactive project chooser |
| Prepare execution | `npm run setup` | Install locked packages and build Linux amd64 Docker images |
| Run checks | `npm run web` or `npm run cli` | Sandbox mode |

The first three work without npm install or Docker. Open the private loopback URL printed by the web command. Keep the URL private and stop the process with Ctrl+C when finished. Docker Desktop should be running in Linux container mode before setup. On Windows, make sure the Docker CLI is on PATH.

## Connect a model

Start a local OpenAI-compatible server with tool calling. SpudCode expects a numeric IPv4 loopback endpoint and defaults to `http://127.0.0.1:18800/v1`. Set `SPUD_ENDPOINT` or pass the address directly.

```sh
npm run cli -- --endpoint http://127.0.0.1:8080/v1
```

Use **Settings → Models** to change the endpoint for this process. Choose the Ollama or llama.cpp preset and edit the port if necessary. Only http://127.0.0.1:PORT/v1 is supported. OpenRouter remains an explicit benchmark provider.

If the server lists one model, it is selected automatically. Otherwise use **Settings → Models** or `/model`. SpudCode does not load weights. For one local handoff, pass `--fallback ID` and optionally `--secondary http://127.0.0.1:PORT/v1`. On one GPU you can swap models yourself and use `/resume`.

## First change

Choose Flask, name the project **Lunch menu** and ask “Add a GET /lunch route that returns today's soup as JSON. Add a test for the response.” Inspect the diff and run checks. Try [the project guide](./projects.md) or [watch the tour](./tour.md).
