# 🥔 SpudCode

[SpudCode overview](https://matthewdeanmartin.github.io/spudcode/) · **[Watch a real model build an app](https://matthewdeanmartin.github.io/spudcode/demo.html)** · No installation, account or API key. On Home, press **Play** to watch Qwen work through failing tests. Choose **Try the website** to publish a post in the blog it built. Compare two runs of the same task, or try the interactive controls with Eliza, a simulated assistant.

**Small office jobs, on your own computer.** Use SpudCode for messy spreadsheets and documents you cannot upload. Many jobs need no AI at all. A small local model can help read long text. With a bigger model, you can describe a tool, give examples and have it built and checked in a browser sandbox.

## What can my computer do?

| You have | Good for | Start with |
|---|---|---|
| **Any computer, no model** | Read, filter, sort, total, merge and reformat files | **Home → Read long spreadsheet rows**, **Work with Excel or CSV** or **Office tools** |
| **A laptop with 16 GB and no GPU** | Reading tier. Compare or label text one row at a time, slowly | The tools above, plus Ministral 3 3B for short questions |
| **A 12–16 GB GPU, such as an RTX 4080** | Small coding jobs, with some repair | Ministral 3 8B or 14B |
| **40 GB or more free, such as a high-memory Mac** | Coding tier. Build small browser tools from a description | Qwen4 35B-A3B |
| **A hosted model and invented data** | Coding tier on any computer. Run the finished tool on your real file offline | Mistral 5 Nano |

The coding rows are based on hosted benchmarks. We have not timed an RTX 4080 or a Mac. On a 2018 laptop CPU, Ministral 3 3B built a one-page mileage calculator in 3 to 7 minutes. Two of three runs passed every check. Expect worse on anything harder. See [the CPU results](bench/results/local-cpu.md).

The no-model tools keep your files in the page. Choose **Export options → Download standalone HTML** to take a copy to a disconnected computer.

In **Benchmark Studio**, write public examples, compare a reference with a deliberately wrong answer, and keep independent checks private. The [browser project guide](docs/browser-projects.md) covers workflows, limits, local file processing and publishing.

[Five rounds of hosted browser benchmarks](bench/results/refocus/README.md) show why the task matters. Qwen4 35B passed Stock Cart ten times out of ten and Second Date twice out of ten. A revised prompt now clarifies how to handle blank lines and the end of input.

[![Watch SpudCode build a tip calculator with Granite](docs/public/media/tip.png)](https://matthewdeanmartin.github.io/spudcode/docs/tour.html)

## Just tell me what to pick

- **Frontier coding** — For a large existing codebase or a broad refactor, use a frontier model with Claude Code or OpenCode.
- **Offline** — On a CPU laptop with 6 GB free, start with **Ministral 3 3B Instruct**. With 40 GB free, try **Qwen4 35B-A3B**.
- **Inexpensive hosted coding** — Start with **Mistral 5 Nano**. Pick **Qwen4 35B-A3B** on OpenRouter to compare the same model family with a local installation.

## Installation

Install [Node.js 22.13+ with npm](https://nodejs.org/), [download the ZIP](https://github.com/matthewdeanmartin/spudcode/archive/refs/heads/main.zip) and extract it. Open **Start SpudCode.cmd** on Windows. On macOS or Linux run `sh "Start SpudCode.command"`. From a checkout you can also run `npm run start:web`. Use `npm run web` for the full browser tools.

Choose **Set up a model** or open **Settings → Providers**. Reuse a running server, select an existing GGUF, download a recommended model or sign in to OpenRouter. **Check model readiness** uses synthetic data. For offline installations, [prepare a transfer folder](docs/offline.md). Choose **Work with Excel or CSV** on Home to use the worksheet tool without a model.

## Where it fits

SpudCode is a fork of SmallCode. Where Claude Code or OpenCode can explore a large repository to find the right change, SpudCode starts with a few files, a supported framework and a known way to run tests. That leaves more of a small model’s context for your problem.

The browser is the application interface.

- **Start from a benchmark.** A built-in challenge doubles as a specification with automated checks. In the web app, you can keep a submitted solution as a project.
- **Bring your own spec.** Describe the app and give examples of correct behavior. SpudCode guides the model through writing, testing and revising the code. If a calculation fails, the model can see the expected and actual totals, fix the code and try again.
- **Improve an existing SpudCode app.** Reopen the project, ask for a change, inspect the result and restore an earlier revision if needed.

Generated code runs in a browser sandbox. Review exported JavaScript before serving it on a separate origin.

## Best models

### OpenRouter

**What should I rent instead of running Qwen35B?** For websites, try `mistralai/mistral-5-nano`. Across three apps and three workflows it passed all nine runs for $0.0148 total. Hosted `qwen/qwen4-35b-a3b` cost $0.0146 and passed four. Claude Haiku 5.5 and DeepSeek V4.1 Flash also passed all nine, each for about $0.030. These are observed costs from [one calibrated comparison](bench/results/cart-tuned.md). They do not predict local speed, future prices or reliability on your code.

For a closer comparison with a local 35B installation, select `qwen/qwen4-35b-a3b` on OpenRouter. Quantization, available context and inference settings can affect the result. Keep sensitive work on your approved server.

The app ships [website presets](src/spud/website-presets.json) for these hosted models. Start with **Automatic · recommended preset**. See [model tiers and settings](docs/benchmarks.md#choose-a-model-and-settings) and [make your first benchmark](docs/author-benchmarks.md). For a change to an existing project, [Ralph loop](docs/browser-projects.md#retry-a-task-with-ralph-loop) retries failed checks using the saved files and fresh context.

#### Earlier ten-site comparison

Our website benchmark asked each model to build the same ten small HTML, CSS and JavaScript apps in one attempt each. Each app earned up to nine points for delivering the files, providing the controls and layout, and passing six simulated user interactions. Only 9/9 counted as a pass.

| Model | Checks passed | Apps passing all checks | Total cost | Total agent time |
|---|---:|---:|---:|---:|
| Qwen4 35B-A3B | 90/90 | 10/10 | $0.005565 | 74 s |
| Mistral 5 Nano | 89/90 | 9/10 | $0.004645 | 77 s |

Both use the default settings. Nano cost slightly less per passing app, including the failed attempt. A frontier model can still be cheaper per completed task if it avoids enough retries. Prices and speed vary by provider.

For spreadsheet work, start with **Qwen4 35B-A3B**. We asked seven hosted models to build four offline apps that clean expenses, summarize spending, fit a regression and chart sales. Qwen4 passed all 36 checks for about $0.0015 total. Mistral 5 Nano passed 29, up from 8 in the previous run. Each model had one attempt per task and a 4,096-token limit per reply.

### Try a model before downloading

Count **free RAM** after opening your usual apps, or **free VRAM** for a GPU. The memory estimates assume a 4-bit download and a short context. You can try any hosted model on any machine. The middle column gives a benchmark candidate in each size class. Hosted scores come from the ten websites above. Local speed and accuracy depend on the model file, settings and hardware.

| Free memory | Try on OpenRouter | Download in SpudCode |
|---|---|---|
| 2–3 GB | [Liquid LFM3 1.7B](https://openrouter.ai/liquid/lfm-3-1.7b) · 53/90 | Qwen2.5-Coder 1.5B Instruct for tiny edits. This is a different model. It can struggle with tool calls. |
| 4–7 GB | [Ministral 3 3B](https://openrouter.ai/mistralai/ministral-3b-2512) · 64/90 | Ministral 3 3B Instruct, our CPU laptop pick. Try having it return complete files in its reply instead of calling editing tools. |
| 6–8 GB VRAM | [Ministral 3 8B](https://openrouter.ai/mistralai/ministral-8b-2512) · 81/90 | Ministral 3 8B Instruct at 8 GB. With less room, Qwen2.5-Coder 7B Instruct used about 5 GiB in our memory test. |
| 12–16 GB | [Qwen3 14B](https://openrouter.ai/qwen/qwen3-14b) · 69/90 or [Ministral 3 14B](https://openrouter.ai/mistralai/ministral-14b-2512) | Both are available locally. Try the 8B model first for websites. It beat Qwen3 14B in this test. |
| 40+ GB | [Qwen4 35B-A3B](https://openrouter.ai/qwen/qwen4-35b-a3b) · 90/90 | Qwen4 35B-A3B if you need offline use. The download is about 33 GB even though only 3B parameters are active per token. |

Use synthetic data for hosted trials. [Liquid’s OpenRouter listing](https://openrouter.ai/liquid/lfm-3-1.7b) says prompts and outputs may be retained for training. Check your provider’s data policy before sending work files. SpudCode applies recommended settings when available and lets you override them.

## Documentation

The installed app includes a searchable offline handbook.

- **Get started** — [Installation](docs/install.md) · [Browser demo](https://matthewdeanmartin.github.io/spudcode/demo.html) · [Video tours](https://matthewdeanmartin.github.io/spudcode/docs/tour.html) · [Offline installation](docs/offline.md) · [Windows HTTPS setup](docs/local-https.md)
- **Build an app** — [User guide](docs/index.md) · [Write a spec](docs/author-projects.md) · [Browser projects](docs/browser-projects.md) · [Projects and checks](docs/projects.md) · [Review a failed run](docs/kiosk-review.md)
- **Compare models** — [Benchmarks](docs/benchmarks.md) · [Website results](bench/results/small-web.md) · [Spreadsheet results](bench/results/data-tiers.md) · [Local memory measurements](bench/results/local-coding-models.md) · [Model tuning results](bench/results/web-presets.md)
- **For agents** — [Agent guides](docs/agents/overview.md) · [Operator skill](operator-skills/spudcode-operator/SKILL.md) · [Machine-readable index](llms.txt)
- **Design and development** — [Design goals](Design.md) · [Roadmap](spec/ROADMAP.md) · [Model presets](spec/SPRINTS_MODEL_PRESETS.md) · [Component guide](spec/COMPONENT_COVERAGE.md) · [USWDS](spec/USWDS.md)

[Contributing](CONTRIBUTING.md) · [Provenance](NOTICE.md) · [MIT](LICENSE) · [SmallCode license](LICENSE.smallcode)
