---
name: get-models
description: Find an exact model for SpudCode, check OpenRouter and local caches, download and verify a Hugging Face GGUF, or select a served model for a benchmark.
---

# Get models

Work from the repository root. Match the requested family, parameter count, instruction tuning and quantization. Record the provider and exact artifact used. A hosted endpoint may use different weights, templates and sampling defaults.

1. Search bench/results and ignored .smallcode/benchmarks for previous runs. Check the configured local endpoint and the loopback Ollama and llama.cpp endpoints with GET /v1/models. Check the user's model cache, SPUD_GGUF and nearby shared models directories. Reuse matching weights. Leave existing servers running.
2. When a hosted model is wanted, query https://openrouter.ai/api/v1/models and compare exact IDs and supported_parameters. For agent runs look for tools. Use the existing SpudCode provider configuration. Keep keys out of output and benchmark traces.
3. For local GGUF weights use the publisher's repository. List candidate files and then fetch the exact filename. For example, run these commands in PowerShell.

~~~powershell
$fetch = '.agents/skills/get-models/scripts/gguf.py'
python $fetch Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF
python $fetch Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF qwen2.5-coder-1.5b-instruct-q4_k_m.gguf
~~~

The helper caches single-file weights under ignored .smallcode/models. Pass --directory to use another cache. It checks size and SHA-256 against the publisher metadata. For a split model retrieve every shard using the publisher's instructions.

4. To serve a file use the setup screen in docs/install.md or run llama-server with -m PATH --jinja --host 127.0.0.1 --port PORT -np 1 -c CONTEXT. Pick an unused port. For CPU measurements add -ngl 0. Check GET /v1/models and use the returned id. Record runtime version, context per slot, template and sampling options. For tool benchmarks inspect actual tool calls and saved files.
