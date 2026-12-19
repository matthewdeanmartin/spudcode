# 🥔 SpudCode

**Build a little app with a little local model.** SpudCode is a fork of [SmallCode](NOTICE.md) for people who want to start a script or app from scratch on everyday hardware. We design for models under 8 billion parameters.

## TL;DR — just tell me what to pick

- **I need frontier-level coding.** Use a frontier model in a full coding agent. Skip SpudCode and small hosted or local models for that job.
- **I need to work offline.** On a CPU laptop with 6 GB free, start with **Ministral 3 3B Instruct** and whole-file editing. With 40 GB free, try **Qwen4 35B-A3B**. [Find your memory tier](#local-models).
- **I want nearly free coding.** Pick **Qwen4 35B-A3B** on OpenRouter. It passed all ten websites for a little over half a cent total. [Compare cost and speed](#openrouter).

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

In the installed sandbox, open **Settings → Harness** to check model compatibility, select a [versioned preset](spec/SPRINTS_MODEL_PRESETS.md) or approve a time and spending budget for automatic tuning. Quick setup generates no tokens.

Use **Settings** to choose a model and **X-ray** to inspect tool calls, failures and model context. Sandboxed Python and JavaScript templates also offer an experimental test-first workflow. [See the results](bench/results/spud-s28.md) and [trace a failed run](docs/kiosk-review.md).

The public demo includes recorded benchmark runs and Eliza, a rule-based practice bot. Installed browser projects use a live model and disposable workers. Docker projects run generated code in Linux containers. Review exports before using them.

[Projects and checks](docs/projects.md) · [CLI](docs/cli.md) · [Benchmarks](docs/benchmarks.md) · [Offline setup](docs/offline.md) · [Design](Design.md) · [Roadmap](spec/ROADMAP.md)

For UI development, run `make storybook` and open [the local component gallery](http://127.0.0.1:6006/). Search Foundations → Inventory for an existing control. Run `make design-check` to verify coverage, visuals and accessibility. See [the component guide](spec/COMPONENT_COVERAGE.md) and [USWDS guidance](spec/USWDS.md).

## Best models

### OpenRouter

In our [ten-website benchmark](bench/results/small-web.md), each model got one attempt per site. A pass required all nine checks. Cost and agent time cover all ten attempts, including failures.

| Model | Checks | Sites passed | Total cost | Agent time |
|---|---:|---:|---:|---:|
| [Qwen4 35B-A3B](https://openrouter.ai/qwen/qwen4-35b-a3b) | 90/90 | 10/10 | $0.005565 | 74 s |
| [Mistral 5 Nano](https://openrouter.ai/mistralai/mistral-5-nano) | 89/90 | 9/10 | $0.004645 | 77 s |

Pick Qwen for the clean sweep or Nano for the lowest cost per passing site here. On harder jobs, a frontier model can cost less per completed task if it saves enough retries. Provider speed and prices vary.

Both picks use standard settings. SpudCode applies [website presets](src/spud/website-presets.json) automatically in **Interactive website** projects when the OpenRouter ID matches. Otherwise it looks for a [general preset](src/spud/recommendations.json). Your project and personal choices take priority.

### Local models

Use **free RAM** for CPU inference or **free VRAM** to keep the model on a GPU. These starting estimates allow room for a short context and the runtime. Longer conversations need more memory.

| Free memory | Start with | Why |
|---|---|---|
| 2–3 GB | [Qwen2.5-Coder 1.5B Instruct](https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF/tree/main) | The 1.12 GB Q4 fits tight spaces. Stick to small edits and expect missed tool calls. |
| 4–7 GB | [Ministral 3 3B Instruct](https://huggingface.co/mistralai/Ministral-3-3B-Instruct-2512-GGUF/tree/main) | Our CPU laptop pick. Try whole files and temperature 0. |
| 6–8 GB VRAM | [Qwen2.5-Coder 7B Instruct](https://huggingface.co/Qwen/Qwen2.5-Coder-7B-Instruct-GGUF) or [Ministral 3 8B Instruct](https://huggingface.co/mistralai/Ministral-3-8B-Instruct-2512-GGUF/tree/main) | Qwen used about 5 GiB in a [memory test](bench/results/local-coding-models.md). At 8 GB, try Ministral for websites. It led the hosted models under 10B with 81/90. |
| 12–16 GB | [Qwen3 14B](https://huggingface.co/ggml-org/Qwen3-14B-GGUF/tree/main) or [Ministral 3 14B](https://huggingface.co/mistralai/Ministral-3-14B-Instruct-2512-GGUF/tree/main) | Try whole files for Qwen or tools for Ministral. They scored 18/18 and 17/18 on [two hosted validation sites](bench/results/web-presets.md). |
| 40+ GB | [Qwen4 35B-A3B](https://huggingface.co/ggml-org/Qwen4-35B-A3B-GGUF/tree/main) | Our top hosted pick. Only 3B parameters are active per token, but the linked Q4_K_M weights total about 33 GB. |

Start with [offline setup](docs/offline.md) and a Q4_K_M build. Hosted scores help narrow the list. Local speed and accuracy depend on your hardware and quantization. Time the same task through passing checks on your two candidates. If the larger model spills into slower memory, try the smaller one first.

[Contributing](CONTRIBUTING.md) · [Provenance](NOTICE.md) · [MIT](LICENSE) · [SmallCode license](LICENSE.smallcode)
