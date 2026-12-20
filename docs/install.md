# Install SpudCode

**Disconnected computer?** Start with [air-gapped installation](./offline.md) before running any package commands.

Want to try the interface first? [Open the public demo](https://matthewdeanmartin.github.io/spudcode/) and choose **Try a file review**. Eliza simulates a conversation. The demo keeps samples in the current browser and includes recorded benchmarks. Install SpudCode to connect your own model, run code or create private benchmarks.

## Start with a browser project

Install [Node.js](https://nodejs.org/) 22.13 or newer with npm and [Git](https://git-scm.com/downloads). Open PowerShell or a terminal and run these commands. Use a checkout you trust.

```sh
git clone https://github.com/matthewdeanmartin/spudcode.git
cd spudcode
make start
```

If you already have the checkout, run `make start` from its root after pulling changes. Without Make use `npm run start:web`. On first use npm needs access to its registry or a populated cache. On later starts the launcher checks the installed packages against the lockfile and skips installation when they match. Existing full installs keep their extras.

The launcher opens your default browser. Keep the terminal open and the printed fallback link private. If prompted for a provider, select **Choose later** to try the form first. Ctrl+C stops SpudCode and local servers it started. Independently running servers stay open.

1. Open **Projects → New project** if the picker is closed. Select **In browser → Interactive form** and name it **Orders**.
2. In Workspace check that the environment says **In browser**. Choose **Files and preview → Preview website**.
3. Change Quantity to 3. At a unit price of 12, the total should be **$36.00**. This first check needs neither a model nor Docker.

[Watch startup](./tour.md#startup) · [Try the form](./tour.md#template) · [Choose a browser project type](./browser-projects.md)

## Connect a coding model

The **provider** handles model requests. The **sandbox** runs the tools. You can pair a local model or a cloud model with either sandbox.

The launcher checks the local model lists on ports 11434, 8080 and 18800. Set `SPUD_ENDPOINT` to replace 18800 with a custom address such as `http://127.0.0.1:9000/v1`. A single service with models opens directly. With several services or none ready, pick a provider in the browser. When a service has multiple models, choose one in Workspace.

- **Ollama** — install [Ollama](https://docs.ollama.com/cli) and put `ollama` on PATH. **Start Ollama** runs `ollama serve`. If the server is empty, download a tool-capable model in Ollama and choose **Check again**.
- **llama.cpp** — install [llama-server](https://github.com/ggml-org/llama.cpp/tree/master/tools/server) on PATH or set `SPUD_LLAMA_SERVER` to the full local path of the executable. Enter the full path of a local GGUF file or set `SPUD_GGUF` before launch. **Start llama.cpp** serves it on port 8080. If loading takes a while, choose **Check again**. Neither launcher downloads model weights.
- **OpenRouter** — follow the [key setup guide](./fast-feedback.md). Keep secrets out of the task and project files. Prompts, code and tool results may leave your machine and incur charges. Choose the model in Workspace before sending.

Try “Change the heading to Wholesale order. Keep both fields and the live total.” Run checks, then repeat the calculation in the preview. A page can load successfully and still give a wrong answer.

### Download a local model

In **Settings → Providers → Download a local model**, choose a model that fits your free memory. Under **Download with**, prefer **Hugging Face CLI (hf)** when available. It can fetch large model files in parallel and may finish much faster than curl. If you have Python, SpudCode can install hf in a private environment. Keep curl or PowerShell as a fallback.

SpudCode checks each file's size and SHA-256. **Save the GGUF only** keeps the weights on disk. To make the model available in Gallery, choose **Start llama.cpp on port 8080** when offered, register it with Ollama, or load the saved file in your existing server.

### Find a running model

**Configured local server** uses the configured address, which can itself be llama.cpp. The **llama.cpp** shortcut always checks port 8080. If llama.cpp is already running on port 18800, choose **Configured local server** and check the address in Settings. To see which models that server offers, open <http://127.0.0.1:18800/v1/models> on the same computer.

The model picker lists the IDs returned by the server. A server running a single GGUF may report just one filename or full path even when many weights are downloaded. Load a different file in that server, use a multi-model server, or start a separate server on an unused port.

## Add browser tools

The minimal install includes websites, interactive forms, JavaScript functions and editing. For Python, WebAssembly, virtual Bash and headless browser benchmarks, stop the server and run `make web` or `npm run web`. Select **In browser**. This command installs the full package set without building Docker images. You can use `make start` again afterward.

## Add Docker when you need Linux tools

Start Docker with Linux containers enabled. In the checkout run `npm run setup` to prepare the images, then `npm run web:docker`. The picker offers both Docker and browser projects. For a choice at launch use `npm run web` or `make web`. A browser project keeps its runtime when reopened. [Compare project types](./projects.md) and [learn about detached jobs](./fast-feedback.md).

## If you get stuck

| Symptom | Check |
| --- | --- |
| Only practice tools appear | Check the address. The public demo has a Home tab. Open the local launch link for live work. |
| Launch link expired | Use the connected browser profile or restart the web command and use the new link. |
| Empty model list | Check that the server is running on the selected port and exposes an OpenAI-compatible /v1 endpoint. |
| Model answers without editing | Confirm it supports tool calls. Look at the requested file path and tool result in X-ray. |
| Docker templates unavailable | You can still run browser projects. For Linux checks start Docker, prepare images and restart in Docker mode. |
| First Python run takes time | Wait for the browser to load Pyodide. Try the form first to verify the connection. |

See [offline installation](./offline.md) for disconnected machines and [local HTTPS](./local-https.md) for a stable development address.
