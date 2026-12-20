---
name: get-models
description: Find an exact model for SpudCode, check OpenRouter and local caches, download and verify a Hugging Face GGUF, or select a served model for a benchmark.
---

# Get models

Work from the repository root. Match the requested family, parameter count, instruction tuning and quantization. Record the provider and exact artifact used. A hosted endpoint may use different weights, templates and sampling defaults.

1. Search bench/results and ignored .smallcode/benchmarks for previous runs. Check the configured local endpoint and the loopback Ollama and llama.cpp endpoints with GET /v1/models. Check the user's model cache, SPUD_GGUF and nearby shared models directories. Reuse matching weights. Leave existing servers running. For a custom installation, use SPUD_ENDPOINT for a running API or SPUD_LLAMA_SERVER and SPUD_GGUF for the local launcher. Keep machine-specific paths outside the repository.
2. When a hosted model is wanted, query https://openrouter.ai/api/v1/models and compare exact IDs and supported_parameters. For agent runs look for tools. Use the existing SpudCode provider configuration. Keep keys out of output and benchmark traces.
3. **Prefer the Hugging Face CLI (`hf download`) when available.** Check `hf version` first. Its parallel transfers can be much faster than curl on large models. In Settings → Providers, choose **Hugging Face CLI (hf)** under **Download with**. If only Python is available, SpudCode can install hf in a private environment. Use curl or PowerShell as a fallback if hf is unavailable or fails.

For a catalog model, use the pinned revision and SpudCode's cache layout. This PowerShell example selects the CPU laptop pick, downloads every required file and verifies each against the catalog. Run it from the repository root.

~~~powershell
$model = Get-Content src/spud/local-models.json -Raw | ConvertFrom-Json |
    Where-Object id -eq 'spud-ministral-3-3b'
$dir = Join-Path $HOME ".spudcode/models/$($model.id)/$($model.revision)"
foreach ($part in $model.files) {
    hf download $model.repo $part.file --revision $model.revision --local-dir $dir
    if ($LASTEXITCODE -ne 0) { throw 'hf download failed' }
    $file = Join-Path $dir $part.file
    if ((Get-Item -LiteralPath $file).Length -ne $part.size -or
        (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash -ne $part.sha256) {
        throw "Verification failed for $file"
    }
}
~~~

For unlisted weights, list candidates with the helper below and prefer `hf download REPO FILENAME --revision COMMIT --local-dir .smallcode/models`. Verify the exact filename, size and SHA-256 against the publisher. The second helper command verifies a cached file or downloads it if absent.

~~~powershell
$fetch = '.agents/skills/get-models/scripts/gguf.py'
python $fetch Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF
python $fetch Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF qwen2.5-coder-1.5b-instruct-q4_k_m.gguf
~~~

The helper caches single-file weights under ignored .smallcode/models. Pass --directory to use another cache. It checks size and SHA-256 against the publisher metadata. For a split model retrieve every shard using the publisher's instructions.

4. To serve a file use the setup screen in docs/install.md or run llama-server with -m PATH --jinja --host 127.0.0.1 --port PORT -np 1 -c CONTEXT. Pick an unused port. For CPU measurements add -ngl 0. Check GET /v1/models and use the returned id. Record runtime version, context per slot, template and sampling options. For tool benchmarks inspect actual tool calls and saved files.
