# Install SpudCode

**Disconnected computer?** Start with [air-gapped installation](./offline.md) before running any package commands.

Want to try the interface first? [Open the public demo](https://matthewdeanmartin.github.io/spudcode/demo.html) and press **Play**. On Home you can replay four real sessions, step through tool calls and open a session in the viewer. Choose **Try the website** on the first recording to publish a post and comment in the generated blog. The demo resets it when you close the preview. The other recordings show screenshots or sample output. Private messages are omitted. **Try a file review** uses Eliza, a simulated assistant. Install SpudCode to connect your own model, run code or create private benchmarks.

## Start with a browser project

Install [Node.js](https://nodejs.org/) 22.13 or newer with npm. [Download SpudCode](https://github.com/matthewdeanmartin/spudcode/archive/refs/heads/main.zip) and extract the ZIP. On Windows double-click **Start SpudCode.cmd**. On macOS and Linux open a terminal in the extracted folder and run `sh "Start SpudCode.command"`.

If you prefer a checkout, use [Git](https://git-scm.com/downloads) and Make.

```sh
git clone https://github.com/matthewdeanmartin/spudcode.git
cd spudcode
make start
```

If you already have the checkout, run `make start` from its root after pulling changes. Without Make use `npm run start:web`. On first use npm needs access to its registry or a populated cache. On later starts the launcher checks the installed packages against the lockfile and skips installation when they match. Existing full installs keep their extras.

The launcher opens your default browser. Keep the terminal open and the printed fallback link private. If prompted for a provider, select **Choose later** to try the form first. Ctrl+C stops SpudCode and local servers it started. Independently running servers stay open.

1. Open **Projects → New project** if the picker is closed. Select **In browser → Interactive form** and name it **Orders**.
2. In Workspace check that the environment says **In browser**. Choose **Files and preview → Preview website**.
3. Change Quantity to 3. At a unit price of 12, the total should be **$36.00**. This first check needs no model.

[Watch startup](./tour.md#startup) · [Try the form](./tour.md#template) · [Choose a browser project type](./browser-projects.md)

## Connect a coding model

The **provider** handles model requests. Your project runs in a browser sandbox. Choose **Set up a model** at startup or **Settings → Providers** in the workspace. To test a selection, choose **Check model readiness**. It asks for text, a small JSON edit and a correction in a disposable browser sample. Only the summary is saved in the browser. Hosted checks ask for approval before sending up to three requests.

The launcher checks ports 11434, 8080 and 18800, recent addresses, and local llama.cpp and Ollama listeners when the operating system permits it. On macOS and Linux the listener lookup uses `lsof`. You can always enter an address like `http://127.0.0.1:9000/v1` or set `SPUD_ENDPOINT`. Select a discovered server, choose a model and press **Connect provider**. Leave **Remember this server and model** checked to keep the choice in your user profile. Only local connections can be restored automatically.

- **Ollama** — install [Ollama](https://ollama.com/download) and restart SpudCode. Choose **Ollama library** under **Model source** to download a model. Downloads and imports use the local server on port 11434. A running server can have several models installed and none in memory.
- **llama.cpp** — install [llama-server](https://github.com/ggml-org/llama.cpp/tree/master/tools/server) on PATH or set `SPUD_LLAMA_SERVER` to the full local path of the executable. Enter the full path of a local GGUF file or set `SPUD_GGUF` before launch. **Start llama.cpp** serves it on port 8080. If loading takes a while, choose **Check again**. Neither launcher downloads model weights.
- **OpenRouter** — follow the [key setup guide](./fast-feedback.md). Keep secrets out of the task and project files. Prompts, code and tool results may leave your machine and incur charges. Choose the model in Workspace before sending.

Try “Change the heading to Wholesale order. Keep both fields and the live total.” Run checks, then repeat the calculation in the preview. A page can load successfully and still give a wrong answer.

### Download a local model

In **Settings → Providers → Download a local model**, choose a model that fits your free memory. Under **Download with**, prefer **Hugging Face CLI (hf)** when available. It can fetch large model files in parallel and may finish much faster than curl. If you have Python, SpudCode can install hf in a private environment. Keep curl or PowerShell as a fallback.

SpudCode checks each file's size and SHA-256. **Save the GGUF only** keeps the weights on disk. To make the model available in Gallery, choose **Start llama.cpp on port 8080** when offered, register it with Ollama, or load the saved file in your existing server.

### Find a running model

**On this computer** shows the addresses that responded. **Configured local server** can also be llama.cpp. The llama.cpp shortcut checks port 8080. If your server is elsewhere, choose its port from the detected servers or edit **Endpoint**.

To reuse weights, select **Use a file on this computer**. SpudCode checks common cache folders. Add your own folder or paste a full GGUF path. Use only trusted files. To install the pinned llama.cpp build on supported platforms, choose **Install llama.cpp**. SpudCode checks the release digest before unpacking it. To use a different executable, set `SPUD_LLAMA_SERVER` before launch. Adjust the port, context, CPU threads or GPU layers in **llama.cpp launch settings**. Only servers started here have a stop button. Use a different port if another application owns the current one.

The memory estimate uses free system RAM. Hardware, context size, GPU memory and quantization affect actual performance. The website comparison comes from hosted models. Test the local file on your own task before relying on it.

The model picker lists the IDs returned by the server. A server running a single GGUF may report just one filename or full path even when many weights are downloaded. Load a different file in that server, use a multi-model server, or start a separate server on an unused port.

## Add browser tools

The minimal install includes websites, interactive forms, JavaScript functions and editing. For Python and headless browser benchmarks, stop the server and run `make web` or `npm run web`. Select **In browser**. This command installs the full package set. You can use `make start` again afterward.

## Work with a spreadsheet

On Home choose **Work with Excel or CSV** and open an XLSX workbook or CSV file. Select the worksheet, filter the rows and pick a column to group by. Choose a numeric column to sum or leave it on Count only. Download the result as a new workbook. The original stays untouched. Export options lets you save a standalone HTML copy of the tool for offline use.

## Read long spreadsheet rows

Some spreadsheets have dozens of columns and pages of text in one cell. On Home choose **Read long spreadsheet rows** and open an XLSX or CSV file up to 50 MB. Check the three column choices at the top. Each row opens as a page with headings and bullets restored.

Search, filter by location or paste a resume to sort by words in common. Mark rows Yes, Maybe or No and add notes. **Download with my decisions** before closing the page, because nothing is saved automatically. Open that CSV here later to continue.

**Export options → Download standalone HTML** saves the reader as one file. It works on a computer without SpudCode and makes no network requests.

## If you get stuck

| Symptom | Check |
| --- | --- |
| Only practice tools appear | Check the address. Open the local launch link for live work. |
| Launch link expired | Use the connected browser profile or restart the web command and use the new link. |
| Empty model list | Check that the server is running on the selected port and exposes an OpenAI-compatible /v1 endpoint. |
| Model answers without editing | Confirm it supports tool calls. Look at the requested file path and tool result in X-ray. |
| First Python run takes time | Wait for the browser to load Pyodide. Try the form first to verify the connection. |

See [offline installation](./offline.md) for disconnected machines and [local HTTPS](./local-https.md) for a stable development address.
