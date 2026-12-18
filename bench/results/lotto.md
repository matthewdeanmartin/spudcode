# Can a small model save a working lottery picker?

On December 18, 2026, Qwen2.5-Coder 1.5B Instruct Q4_K_M left the
starter unchanged in all six ordinary requests at 2,048 tokens. Asking
for specific tools made it save code every time. The hardest remaining
requirement was sorting the numbers.

| 1.5B prompt | Context | Saved app.js | Passed |
|---|---:|---:|---:|
| Chat then “Please do it.” | 2,048 | 0/3 | 0/3 |
| Full task directly | 2,048 | 0/3 | 0/3 |
| Explicit tool names | 2,048 | 3/3 | 1/3 |
| Tool names and algorithm | 2,048 | 3/3 | 3/3 |
| Chat then “Please do it.” | 4,096 | 0/3 | 0/3 |
| Full task directly | 4,096 | 0/3 | 0/3 |

Doubling the context did not recover any edits. At 2,048 the ordinary
requests used at most 690 input tokens. The strongest result is for
following a supplied algorithm, a simpler task than devising one.

### Prompt that passed three times

> Call write_file now with path app.js and the complete JavaScript source. Define function main(data). If data is 0 return []. Otherwise fill a new Set with Math.floor(Math.random()*49)+1 until its size is 6. Return Array.from(theSet).sort((a,b)=>a-b). Then call run_tests.

### Reproduce

Use the [model skill](../../.agents/skills/get-models/SKILL.md) to fetch
the GGUF. Start llama-server with the following options and run the Node
commands from another terminal. Use new output paths for subsequent runs.

```powershell
$file = '.smallcode/models/qwen2.5-coder-1.5b-instruct-q4_k_m.gguf'
llama-server -m $file -ngl 0 --host 127.0.0.1 --port 18943 --jinja -c 2048 -np 1 -t 5 -a lotto
node bench/lotto.js http://127.0.0.1:18943/v1 lotto .smallcode/base.jsonl
node bench/lotto.js http://127.0.0.1:18943/v1 lotto .smallcode/hint.jsonl recipe
# Restart the server with -c 4096 for the context comparison.
node bench/lotto.js http://127.0.0.1:18943/v1 lotto .smallcode/context.jsonl chat direct
```

## What went wrong

* In a fresh browser JavaScript function project, the model received the
  task and example in the system prompt. After “Hey can you see the task?”
  it said yes three times. After “Please do it.” it asked twice for details
  already supplied and declined once. It made zero tool calls.
* Repeating the full task directly produced fenced JSON for a fictitious
  tool called main with data 6 in all three runs. The model confused the
  function it should write with the tools it could call.
* Naming write_file and run_tests got three edits. SpudCode recovered
  the calls from text. Seeds 17 and 42 passed the public zero-input example
  but omitted the final numeric sort. Seed 73 sorted and passed the hidden
  checks. All three used a random sort comparator to shuffle, which can
  bias the selection. The grader only checks the stated output properties.

The [browser session](../../ui/browser-work.js) supplies the task but
has no mandatory edit gate. The [session loop](../../src/spud/session.js)
can return answered on text alone. An acknowledgment therefore ends the
request. Inspect X-ray for a successful write_file and check the saved code.

## Method

The [runner](../lotto.js) uses SpudCode Session, browser file tools and a
sandboxed Chromium worker. The task is present in every condition. Public
checks require main(0) to return an empty array. Hidden checks call main(6)
32 times and require six different integers in 1–49 in increasing order
per draw and variation across draws. The grader scores the final saved file
even after a deadline. It does not measure statistical fairness.

OpenRouter had no matching model in its live catalog. A search of SpudCode
benchmark history, saved results and local benchmark files found no previous
run under this exact model name. The local 7B results are for a different model.

* [Publisher GGUF](https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF/blob/f86cb2c1fa58255f8052cc32aeede1b7482d4361/qwen2.5-coder-1.5b-instruct-q4_k_m.gguf)
  with SHA-256 cc324af070c2ecbfd324a30884d2f951a7ff756aba85cb811a6ec436933bb046.
* Intel i7-8750H, llama.cpp b10456, CPU only, five threads, one slot,
  embedded Jinja tool template, temperature 0.2, seeds 17, 42 and 73.
  Each user request has a 150-second limit, eight turns and 16 tools.
  This differs from the reported Ollama and Core Ultra setup.
* The cached Qwen3 4B Instruct 2507 Q4_K_M comparison used only seed 17
  at 2,048 tokens. All three saved files passed. The chat attempt hit
  the deadline after the edit. The direct and guided attempts finished
  normally. Further repeats were stopped to free the CPU for the 1.5B.
