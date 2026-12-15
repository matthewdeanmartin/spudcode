See [SpudCode setup](../README.md) for current defaults and [agent tests](../bench/README.md) for OpenRouter. The following describes the legacy SmallCode runner.

# Disposable workspace for Second Date

Experimental opt-in runner. No change to the native benchmark default.
The goal is to contain a mistaken shell command even when expansion of a
missing variable turns its target into the filesystem root.

The host runs llama.cpp and the JavaScript grader at their usual CPU and
GPU settings. Only untrusted work uses the worker image. Each pass starts
a disposable workspace for SmallCode and its tools. A fresh instance of the
same image then runs the submitted game against nine inputs. The host sends
plain text, compares returned transcripts with its own oracle and decides
whether to repair. It never executes game.py. The default is one creation
pass. An explicit --repair enables same-model repair only after a nonzero score.

## Build and check isolation

Use a trusted checkout, a local Docker engine configured for Linux containers
and a native single-model llama.cpp server on loopback. Building downloads
dependencies. Running uses the prebuilt image and needs no worker network.
Use the matching port for the chosen model.

```powershell
docker build -f containers/Dockerfile -t spudcode-worker:local .
node containers/smoke.js
```

The smoke test uses a mock response and the real SmallCode CLI. It checks
UID, capabilities, networking, no-new-privileges, the absence of a Docker
socket and model credentials, read-only application files and writable
scratch space. The scripted model writes a draft, hits its output cap and
patches the draft. A second worker runs the fixture and the host verifies
its expected 1/9. Another scenario interleaves failed commands with reads
and checks the nonzero stop, tool count and preserved draft. This integration check passed on Docker Desktop for Linux
containers on Windows on December 15, 2026.

## Native local inference

```powershell
$env:SMALLCODE_BASE_URL = 'http://127.0.0.1:18801/v1'
node containers/run.js
```

Inspect the phase JSON reports under .smallcode/benchmarks/isolated-*.
Exit codes are 0 for a perfect final score, 1 for a partial result and 2
for infrastructure failure. No generated path or patch is applied to the host.

## Explicit OpenRouter comparison

For the draft and guided controllers on local llama.cpp or OpenRouter
see [single-file experiments](SINGLE_FILE.md).

With OPENROUTER_API_KEY in the host environment, run
`node containers/openrouter.js` for the original five or
`node containers/openrouter.js --ten` for the four previous scorers and
six additions. Each command purchases one creation pass per selected model.
Pass explicit model IDs in place of the flag to select a subset.
This sends the worker's messages, tool schemas and tool results to the
chosen provider through OpenRouter. The host fixes the provider and model
and disables provider fallback. The API key remains outside Docker.
Read the phase timings, request metadata, costs, source and nine checks
in .smallcode/benchmarks/router-*/. The host limits each run to 24 HTTP
requests. Check the report for errors even if a draft was saved.

## Boundary and remaining checks

* No bind mount, Docker socket, host device, GPU, host credentials or network
  interface to the outside. The root is read-only. A non-root worker with
  dropped capabilities writes to temporary storage. Runtime limits apply
  only to the worker. Use a Docker configuration without automatic proxy
  credentials or custom mounts.
* The host accepts bounded JSON over pipes and relays text chat to the
  selected endpoint. The worker cannot choose a URL or pass HTTP headers.
  Use a dedicated local inference server with no external tools.
* The 766-second coding clock covers the agent. A separate outer timeout
  covers worker teardown. A worker failure before final export can lose
  the entire draft. Keep the native CLI away from untrusted code.
* Before adoption test benign sentinel files, an attempted out-of-scope
  write, no network, cancellation, lingering children, malformed replies,
  resource limits and score parity. Do this in a disposable test environment.
  The offline tests mock execution. They do not establish runtime isolation.
  All nine games share one execution container and can interfere with
  later transcripts. This design targets accidents, with no guarantee of
  tamper-proof grading or protection from container runtime vulnerabilities.
