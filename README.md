# 🥔 SpudCode

**Build a little app with a little local model.** SpudCode is a coding agent for underpowered or locked-down laptops. It’s designed for models under 8B parameters and small projects you can test, like a time-off calculator, a data cleanup script or a Flask service.

[![Watch SpudCode build a tip calculator with Granite](docs/public/media/tip.png)](https://matthewdeanmartin.github.io/spudcode/docs/tour.html)

## Just tell me what to pick

- **Frontier coding** — For a large existing codebase or a broad refactor, use a frontier model with Claude Code or OpenCode.
- **Offline** — On a CPU laptop with 6 GB free, start with **Ministral 3 3B Instruct**. With 40 GB free, try **Qwen4 35B-A3B**.
- **Nearly free** — Pick **Qwen4 35B-A3B** on OpenRouter. It passed every check in our ten-task website benchmark for just over half a cent total.

## Installation

The installed app needs Git, Node.js 22.13+ and npm. Browser projects work without Docker. Docker adds Linux environments for projects such as Flask services and shell scripts. Models can run locally through Ollama or llama.cpp, or remotely through OpenRouter.

The public demo uses a practice bot and recorded runs. Install SpudCode to use your own model.

## Where it fits

SpudCode is a fork of SmallCode. Where Claude Code or OpenCode can explore a large repository to find the right change, SpudCode starts with a few files, a supported framework and a known way to run tests. That leaves more of a small model’s context for your problem.

SpudCode has both a web interface and a CLI.

- **Start from a benchmark.** A built-in challenge doubles as a specification with automated checks. In the web app, you can keep a submitted solution as a project.
- **Bring your own spec.** Describe the app and give examples of correct behavior. SpudCode guides the model through writing, testing and revising the code. If a calculation fails, the model can see the expected and actual totals, fix the code and try again.
- **Improve an existing SpudCode app.** Reopen the project, ask for a change, inspect the result and restore an earlier revision if needed.

Small models make mistakes, including in shell commands. SpudCode runs generated code in an isolated browser environment or a disposable Docker container. Review exported code before running it on your machine.

## Best models

### OpenRouter

Our website benchmark asked each model to build the same ten small HTML, CSS and JavaScript apps in one attempt each. Each app earned up to nine points for delivering the files, providing the controls and layout, and passing six simulated user interactions. Only 9/9 counted as a pass.

| Model | Checks passed | Apps passing all checks | Total cost | Total agent time |
|---|---:|---:|---:|---:|
| Qwen4 35B-A3B | 90/90 | 10/10 | $0.005565 | 74 s |
| Mistral 5 Nano | 89/90 | 9/10 | $0.004645 | 77 s |

Both use the default settings. Nano cost slightly less per passing app, including the failed attempt. A frontier model can still be cheaper per completed task if it avoids enough retries. Prices and speed vary by provider.

### Local models

For CPU inference, count **free RAM** after your usual apps are open. For GPU inference, count **free VRAM**. These are starting estimates for 4-bit GGUF models with short contexts. Hosted benchmark scores help shortlist models, but local speed and accuracy depend on the hardware and model file.

| Free memory | Model | What to expect |
|---|---|---|
| 2–3 GB | Qwen2.5-Coder 1.5B Instruct | Best for tiny edits. It can struggle to call tools. |
| 4–7 GB | Ministral 3 3B Instruct | Our CPU laptop pick. Try having it return complete files in its reply instead of calling editing tools. |
| 6–8 GB VRAM | Qwen2.5-Coder 7B Instruct or Ministral 3 8B Instruct | Qwen used about 5 GiB in a memory test. At 8 GB, Ministral is our website pick with 81/90 on the hosted benchmark. |
| 12–16 GB | Qwen3 14B or Ministral 3 14B Instruct | In a separate hosted test of two websites, Qwen passed 18/18 checks and Ministral passed 17/18. |
| 40+ GB | Qwen4 35B-A3B | Only 3B parameters are active per token, but the recommended 4-bit download totals about 33 GB. |

The installed app can download these local models. For supported OpenRouter models it applies recommended settings automatically. You can choose any compatible model and override its settings.

## Documentation

The installed app includes a searchable offline handbook.

- **Get started** — [Installation](docs/install.md) · [Browser demo](https://matthewdeanmartin.github.io/spudcode/) · [Video tours](https://matthewdeanmartin.github.io/spudcode/docs/tour.html) · [Offline installation](docs/offline.md) · [Windows HTTPS setup](docs/local-https.md)
- **Build an app** — [User guide](docs/index.md) · [Write a spec](docs/author-projects.md) · [Browser projects](docs/browser-projects.md) · [Projects and checks](docs/projects.md) · [CLI](docs/cli.md) · [Review a failed run](docs/kiosk-review.md)
- **Compare models** — [Benchmarks](docs/benchmarks.md) · [Website results](bench/results/small-web.md) · [Local memory measurements](bench/results/local-coding-models.md) · [Model tuning results](bench/results/web-presets.md)
- **For agents** — [Agent guides](docs/agents/overview.md) · [Operator skill](operator-skills/spudcode-operator/SKILL.md) · [Machine-readable index](llms.txt)
- **Design and development** — [Design goals](Design.md) · [Roadmap](spec/ROADMAP.md) · [Model presets](spec/SPRINTS_MODEL_PRESETS.md) · [Component guide](spec/COMPONENT_COVERAGE.md) · [USWDS](spec/USWDS.md)

[Contributing](CONTRIBUTING.md) · [Provenance](NOTICE.md) · [MIT](LICENSE) · [SmallCode license](LICENSE.smallcode)
