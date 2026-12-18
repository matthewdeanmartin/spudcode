# 🥔 SpudCode

**Build a little app with a little local model.** SpudCode is a fork of [SmallCode](NOTICE.md) for people who want to start a script or app from scratch on everyday hardware. We design for models under 8 billion parameters.

Pick a template and describe one change. For a Flask app, the model starts with an app factory, a test client and a known pytest command. It chooses how to inspect, edit and test. SpudCode checks the result, feeds failures back and keeps a revision you can restore.

[Try the browser demo](https://matthewdeanmartin.github.io/spudcode/) · [Watch the web and terminal tours](https://matthewdeanmartin.github.io/spudcode/docs/tour.html) · [Read the guide](docs/index.md)

[![Creating a project, inspecting a failed benchmark edit and trying Eliza](docs/public/media/tour.gif)](https://matthewdeanmartin.github.io/spudcode/docs/tour.html)

## Start here

From a checkout with Node.js 22.13 or newer, run `npm run web:workspace` or `npm run cli:workspace`. You can create a project and inspect files immediately. To ask for changes, connect a [local model with tool calling](docs/index.md#connect-a-model) or [opt into OpenRouter](docs/fast-feedback.md). Named projects support background tasks that continue after closing the terminal.

Run `npm ci --ignore-scripts` once, then `make web` or `npm run web` to choose **Docker**, **In browser** or **Edit only**. Browser projects run JavaScript, WebAssembly text and Python in your tab. Pick a configured local server, Ollama or llama.cpp. Named projects autosave after completed turns. Use **Projects → New project** to choose an execution environment, or **Continue as project** from a benchmark submission. See [browser projects and paired trials](docs/browser-projects.md).

For the full Docker project library and Linux workers, start Docker with Linux containers and run the following commands.

```sh
npm run setup
npm run web:docker
```

For a stable Windows development address, see [the installed HTTPS site](docs/local-https.md).

Prefer a terminal? Run `npm run cli` and type `/help`. With Make installed, `make` lists the shortcuts, including `make setup`, `make web` and `make cli`.

## Where it fits

Choose from eight templates across Python, JavaScript, Ruby, PowerShell, Bash and SQLite. A small, known layout gives the model room to focus on the task. Opening an arbitrary repository is outside the design. A guided state machine lets the model revisit failed checks, change editing strategy or stop. Passing the template tests only covers what those tests assert.

Use a Session Project for standalone conversations. In a coding project you can keep multiple conversations around the same files, or start a request from the file browser.

Use **Settings** to choose a model and **X-ray** to inspect tool calls, failures and model context. Sandboxed Python and JavaScript templates also offer an experimental test-first workflow. [See the results](bench/results/spud-s28.md) and [trace a failed run](docs/kiosk-review.md).

The public demo includes recorded benchmark runs and Eliza, a rule-based practice bot. Installed browser projects use a live model and disposable workers. Docker projects run generated code in Linux containers. Review exports before using them.

[Projects and checks](docs/projects.md) · [CLI](docs/cli.md) · [Benchmarks](docs/benchmarks.md) · [Offline setup](docs/offline.md) · [Design](Design.md) · [Roadmap](spec/ROADMAP.md)

[Contributing](CONTRIBUTING.md) · [Provenance](NOTICE.md) · [MIT](LICENSE) · [SmallCode license](LICENSE.smallcode)
