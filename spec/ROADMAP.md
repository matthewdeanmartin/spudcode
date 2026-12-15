# SpudCode roadmap

These are planned changes following the [six initial sprints](SPRINTS.md).
The [design principles](../Design.md) define which workloads we support.

See [Pages delivery](PAGES.md) for the current demo. The standalone browser model currently supports prompting only.

## 1. Let visitors try a small project in the browser

The current Vue client needs a local Node server. Build a standalone demo
that opens without installing Node, Docker or a model server.

1. Ship a small JavaScript project with a failing test, sample input and a
   recorded agent session. Let visitors inspect the files, step through
   the repair, see the diff and reset. Label the replay throughout.
2. Offer **Try a live local model** on compatible browsers. Start with
   [Chrome's Prompt API](https://developer.chrome.com/docs/ai/prompt-api).
   Chrome manages Gemini Nano and the initial download. This path cannot
   select an arbitrary Granite GGUF. Check for `LanguageModel` and call
   `LanguageModel.availability()` with the intended options. Ask before
   starting a download, show progress, support cancellation and explain
   possible CPU use. Never start inference just because the page loaded.
3. Reuse the Vue event views and tool contracts. Give the model read and
   edit tools over sample files in memory. Show the actual diff. Keep
   live execution disabled until an isolated browser runner is verified.
   Distinguish recorded test output from fresh verification.
4. For installed-only features, show a labeled replay and how to try
   the feature in the installed app. Add a browser example to each
   subsequent feature's acceptance checks.

Chrome currently specifies **more than 4 GB VRAM** for GPU inference or
**at least 16 GB RAM and four CPU cores** for CPU inference, plus platform
and storage requirements. Check [current requirements](https://developer.chrome.com/docs/ai/prompt-api)
at implementation time. A 4 GB GPU is a reason to design the replay first.

**Done when** a visitor on an unsupported or policy-restricted machine
can finish the replay with no credentials, model download or cloud call.
A supported visitor can opt into live edits and cancel them. Test both
paths with simulated availability states in CI. Keep real inference out
of CI and never embed a provider key in client assets.

## 2. Calibrate small projects by stack

Keep current limits while collecting evidence. Use Python, JavaScript,
Ruby, PowerShell, Bash and SQLite examples. Include scripts, small app
features and repairs described by a symptom and a failing example.

- Hold behavior fixed while splitting the same implementation into
  different numbers of modules. Separately vary fixture bytes and the
  number of files required to solve a task. Include cases near the current
  limits. Record rejected inputs separately from model failures.
- Track file count, source and fixture bytes, lines of code, peak input
  tokens per request, files read and changed, diagnostic volume, worker
  startup and test time, total duration, tool calls and verified outcomes.
- Run the same model cohort on matched cases and check proposed defaults
  on held-out tasks. Keep defaults provisional where evidence is sparse.
  Publish the results and the rationale per stack.

## 3. Make project budgets adjustable

Apply one shared policy to imports, starter files, edits and exports
across the CLI and Vue. Display active defaults and any user override.
On failure, name the affected file and show actual and allowed sizes.
Offer a smaller scope or an explicit adjustment. Only the user may raise
the budget. Show the same interaction in the browser demo.

**Done when** boundary tests cover exact limits, one unit over, multibyte
text, replacement edits and invalid settings. A rejected change leaves
the prior project intact. Raising a project limit grants no additional
host access. Large-repository search remains outside the benchmark suite.
