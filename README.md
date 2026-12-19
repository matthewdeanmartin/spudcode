# 🥔 SpudCode

**Build a little app with a little local model.** SpudCode is a fork of [SmallCode](NOTICE.md) for people who want to start a script or app from scratch on everyday hardware. We design for models under 8 billion parameters.

Pick a template and describe one change. For a Flask app, the model starts with an app factory, a test client and a known pytest command. It chooses how to inspect, edit and test. SpudCode checks the result, feeds failures back and keeps a revision you can restore.

**AI agents** — [Choose a guide](docs/agents/overview.md) · [Operator skill](operator-skills/spudcode-operator/SKILL.md) · [Machine-readable index](llms.txt). The local server also serves `/llms-full.txt` and `/spudcode-capabilities.json`.

**Offline handbook** — Open **Help → Search all guides** in the app, or run `node scripts/handbook.cjs` from the checkout with Node.js alone. For an isolated computer, start with [air-gapped installation](docs/offline.md).

[Try the browser demo](https://matthewdeanmartin.github.io/spudcode/) · [Watch the web and terminal tours](https://matthewdeanmartin.github.io/spudcode/docs/tour.html) · [Installation](docs/install.md) · [Read the guide](docs/index.md)

[![A tip calculator built by Granite in SpudCode](docs/public/media/tip.png)](https://matthewdeanmartin.github.io/spudcode/docs/tour.html)

## Start here

Install Node.js 22.13+ with npm. For a first browser project run

```sh
git clone https://github.com/matthewdeanmartin/spudcode.git
cd spudcode
make start
```

Without Make, use `npm run start:web`. The launcher installs the minimal packages, opens your browser and looks for a local model. You can start Ollama, start llama.cpp with an existing GGUF file, opt into OpenRouter or choose later. [See the walkthrough](docs/install.md). No Docker or model download is required to try the interactive form.

Use `make web` or `npm run web` for the full installation and the environment chooser. This adds browser Python, WebAssembly, virtual Bash and browser benchmarks. Named projects autosave after completed turns. Named Docker and edit-only projects support background tasks. Keep the tab open for browser execution.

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

For UI development, run `make storybook` and open [the local component gallery](http://127.0.0.1:6006/). Search Foundations → Inventory for an existing control. Run `make design-check` to verify coverage, visuals and accessibility. See [the component guide](spec/COMPONENT_COVERAGE.md) and [USWDS guidance](spec/USWDS.md).

[Contributing](CONTRIBUTING.md) · [Provenance](NOTICE.md) · [MIT](LICENSE) · [SmallCode license](LICENSE.smallcode)
