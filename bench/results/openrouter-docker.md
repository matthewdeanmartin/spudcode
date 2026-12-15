# Second Date on OpenRouter, December 15, 2026

One scored creation per model. No repair pass or hidden test feedback.
The [controller](../../containers/openrouter.js) pinned the model and
provider for every request including helpers. The SmallCode CLI used
direct routing in a fresh Linux container. A second disposable container
executed the Python. The host compared all nine transcripts. The worker
had no host mounts, Docker socket, external network or provider key.

| Model | Provider | Passed | Agent | End to end | HTTP requests | Tools counted | USD |
|---|---|---:|---:|---:|---:|---:|---:|
| Llama 3.1 8B Instruct | Groq | 0/9 incomplete | 4.49 s | 5.58 s | 5 | 1 | 0.000195 |
| Qwen3.5 9B | Prime Intellect | 7/9 | 9.72 s | 12.26 s | 4 | 1 | 0.000579 |
| Ministral 3B 2512 | Mistral | 6/9 | 5.96 s | 8.12 s | 4 | 1 | 0.000603 |
| Ministral 8B 2512 | Mistral | 7/9 | 9.59 s | 10.90 s | 4 | 1 | 0.000940 |
| Granite 4.2 8B | CoreWeave | 9/9 | 135.18 s | 136.52 s | 21 | 14 | 0.004316 |

End to end includes container startup, cleanup and grading. The one-time
image build and smoke test are excluded. Agent time is the CLI lifetime
inside the worker. Costs sum OpenRouter usage fields on successful
responses. An extra Groq launch cost $0.000186 and 2.81 seconds before
an HTTP 400 stopped the initial relay without exporting a file. After
changing the relay to forward upstream errors, a repeat produced a draft
but two post-write HTTP 400 responses prevented normal completion.
Treat Llama as inconclusive. Total reported cost was $0.006819.

* Qwen counted invalid lines toward the three-turn limit.
* Ministral 3B failed signs and budget, malformed input and early EOF.
* Ministral 8B printed the right turn scores but missed two final maxima.
* Granite's saved intermediate draft passed 8/9 on separate Docker replay.
  Nine shell requests followed the first write. One later 8,192-token
  response hit its cap after 77.2 seconds. The subsequent patch printed
  INVALID for a blank line and raised the score to 9/9. A short timer
  based only on inactivity since the first write could lose this fix.

The [prompt](../write-dating.js) directs the agent to use write_file.
Grading requires the file and correct behavior. The CLI can execute more
tools and revise the file within one round. This trial measures the
whole workflow. These cloud models differ from the local GGUFs.
