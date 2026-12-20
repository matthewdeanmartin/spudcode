# Web agents with calibrated presets

OpenRouter · December 20, 2026 · 11 models · [Attempt data](cart-tuned.csv)

**Mistral 5 Nano was the least expensive model to pass every check in all nine from-scratch runs.** Haiku and DeepSeek also passed all nine. Luna missed one baseline. The previous pilot's low Haiku scores were poor evidence of coding ability. In this run none of the six finalists hit a length cutoff on any of the three scored tasks.

## Six models on the same nine runs

| Model | Perfect apps | Reported USD | Total seconds |
| --- | ---: | ---: | ---: |
| qwen/qwen4-35b-a3b | 4/9 | $0.014566 | 364 |
| mistralai/mistral-5-nano | 9/9 | $0.014788 | 296 |
| openai/gpt-6-luna | 8/9 | $0.019298 | 245 |
| z-ai/glm-5.3-flash | 5/9 | $0.019319 | 526 |
| deepseek/deepseek-v4.1-flash | 9/9 | $0.029663 | 366 |
| anthropic/claude-haiku-5.5 | 9/9 | $0.029664 | 251 |

The results support trying Nano first for inexpensive hosted builds. Qwen4 35B remains a useful local candidate, although these hosted runs give no evidence about any particular laptop. On Stock Cart the added guidance and autonomy each delivered two more perfect apps in aggregate. On Lot Returns each workflow delivered four perfect apps. Autonomous runs cost almost twice as much as baseline on that task.

## Workflow comparisons

Only models with a grade in all three workflows contribute to a task's totals. Truncated counts sessions ending on a length cutoff. A zero is a real grade. Each per-model cost below sums reported charges for graded submissions on that task.

| App | Workflow | Perfect | Checks | Truncated | Reported USD |
| --- | --- | ---: | ---: | ---: | ---: |
| Stock Cart | Baseline | 5/11 | 83/99 | 1 | $0.016951 |
| Stock Cart | Guided | 7/11 | 80/99 | 1 | $0.019626 |
| Stock Cart | Autonomous | 7/11 | 81/99 | 1 | $0.031951 |
| Lot Desk | Baseline | 6/11 | 154/231 | 1 | $0.032919 |
| Lot Desk | Guided | 4/11 | 153/231 | 1 | $0.037417 |
| Lot Desk | Autonomous | 5/11 | 155/231 | 1 | $0.039645 |
| Lot Returns | Baseline | 4/6 | 203/234 | 0 | $0.015559 |
| Lot Returns | Guided | 4/6 | 200/234 | 0 | $0.016746 |
| Lot Returns | Autonomous | 4/6 | 220/234 | 0 | $0.030507 |

### Stock Cart · 9 checks

| Model | Baseline | Guided | Autonomous | Graded USD |
| --- | ---: | ---: | ---: | ---: |
| qwen/qwen4-35b-a3b | 9 | 9 | 9 | $0.00297 |
| mistralai/mistral-5-nano | 9 | 9 | 9 | $0.00222 |
| mistralai/ministral-14b-2512 | 8 | 8 | 8 | $0.00446 |
| mistralai/ministral-8b-2512 | 8 | 9 | 8 | $0.00851 |
| liquid/lfm-3-1.7b | 2 | 0 | 9 | $0.01825 |
| mistralai/ministral-3b-2512 | 5 | 2 | 2 | $0.00622 |
| qwen/qwen3-14b | 8 | 7 | 0 | $0.00740 |
| openai/gpt-6-luna | 9 | 9 | 9 | $0.00329 |
| anthropic/claude-haiku-5.5 | 9 | 9 | 9 | $0.00717 |
| deepseek/deepseek-v4.1-flash | 9 | 9 | 9 | $0.00387 |
| z-ai/glm-5.3-flash | 7 | 9 | 9 | $0.00417 |

### Lot Desk · 21 checks

| Model | Baseline | Guided | Autonomous | Graded USD |
| --- | ---: | ---: | ---: | ---: |
| qwen/qwen4-35b-a3b | 21 | 15 | 20 | $0.00625 |
| mistralai/mistral-5-nano | 21 | 21 | 21 | $0.00363 |
| mistralai/ministral-14b-2512 | 12 | 10 | 6 | $0.01313 |
| mistralai/ministral-8b-2512 | 3 | 8 | 6 | $0.01760 |
| liquid/lfm-3-1.7b | 0 | 1 | 1 | $0.01527 |
| mistralai/ministral-3b-2512 | 6 | 3 | 4 | $0.00861 |
| qwen/qwen3-14b | 7 | 14 | 13 | $0.01457 |
| openai/gpt-6-luna | 21 | 21 | 21 | $0.00625 |
| anthropic/claude-haiku-5.5 | 21 | 21 | 21 | $0.00962 |
| deepseek/deepseek-v4.1-flash | 21 | 21 | 21 | $0.00983 |
| z-ai/glm-5.3-flash | 21 | 18 | 21 | $0.00522 |

The original Ministral 8B and 14B baseline sessions hit a 64,000-byte harness input guard. Both are ungraded in the CSV. We repeated those two cells with older exchanges trimmed at 48 KiB, matching the context policy already used by the modular workflows. The retries scored 3 and 12 respectively. The 8B retry reduced context three times. The 14B retry stayed below the threshold. Excluding these two models entirely leaves 6/9, 4/9 and 5/9 perfect apps respectively. Both interruptions and both retries count toward reported spending.

### Lot Returns · 39 checks

| Model | Baseline | Guided | Autonomous | Graded USD |
| --- | ---: | ---: | ---: | ---: |
| qwen/qwen4-35b-a3b | 23 | 11 | 29 | $0.00535 |
| mistralai/mistral-5-nano | 39 | 39 | 39 | $0.00894 |
| openai/gpt-6-luna | 24 | 39 | 39 | $0.00976 |
| anthropic/claude-haiku-5.5 | 39 | 39 | 39 | $0.01287 |
| deepseek/deepseek-v4.1-flash | 39 | 39 | 39 | $0.01596 |
| z-ai/glm-5.3-flash | 39 | 33 | 35 | $0.00993 |

## Fresh-context feature and repair runs

Every model started from the same three files of a saved Qwen4 35B warehouse app, verified at 21/21 before the change. The assignment was to add returns without breaking reservations. Each autonomous session used the post-review tools. A separate public acceptance journey checks a refund, an invalid action and undo/redo. Failure starts a fresh session with current files, the goal and a public reproduction. No prior chat, working notes, browser state, private checks or grades enter the next session. Stop after acceptance, a provider failure or three rounds. Scores are successive independent checks out of 39. Use the last grade, even after a regression.

| Model | Private scores in order | Public acceptance | Reported USD |
| --- | --- | --- | ---: |
| anthropic/claude-haiku-5.5 | 39 | passed | $0.006405 |
| openai/gpt-6-luna | 39 | passed | $0.002923 |
| mistralai/mistral-5-nano | 39 | passed | $0.002490 |
| deepseek/deepseek-v4.1-flash | 39 | passed | $0.005421 |
| qwen/qwen4-35b-a3b | 35 | passed | $0.004312 |
| z-ai/glm-5.3-flash | 30 → 39 | passed | $0.012641 |

Four models passed all 39 checks in their first repair-benchmark session. GLM initially returned units in the wrong order. It hit the turn limit, failed the public refund reproduction and went from 30 to 39 in a fresh session. The second session opened the exact saved files from the first, with just the system and user messages. Qwen's 35 passed the public journey and still failed to refund across reused IDs. The loop can only repair a problem that its public checks expose.

### Browser timing audit

A frame-load or control timeout appeared in three otherwise runnable submissions. We serially replayed each saved submission twice without any generation. Both replays agreed on the individual check outcomes. Luna's baseline Returns score changed from 22 to 24. Luna's feature run went from 33 to 39 and DeepSeek's from 25 to 39. Tables use the replayed scores and the CSV preserves original_score. The browser now allows six seconds for loading under concurrency, keeping the action and overall deadlines unchanged. Missing controls in empty JavaScript submissions did not trigger a regrade.

## What went wrong in the weakest submissions

- **History snapshots.** Luna's 24/39 baseline and Qwen's 23/39 baseline saved state after mutation. Their first undo could restore the current state. Qwen also emitted undefined invoices below the discount threshold. Its 11/39 guided version accepted an impossible reservation. All passed the two public examples. An optional generic check now undoes the second public action, compares the first result, redoes it and compares the second. Offline replay on the 18 Lot Returns files caught four of six imperfect submissions and rejected none of the twelve perfect ones. This measures detection only.
- **Remaining misses.** GLM's 33/39 guided app showed old state on invalid input. Its 35/39 autonomous version misallocated refunds across reused IDs. A general inverse check cannot establish transactional correctness across all sequences.
- **Tool friction.** Six of Qwen's eleven interaction calls on autonomous returns exceeded eight actions. The page resets on each call, so splitting a sequence loses state. Raising the bounded maximum to 24 accepted all eleven argument lists in offline validation. GLM repeatedly tried Node globals in the virtual shell. The tool now documents the worker environment and points DOM work to browser interaction. No host shell was added.
- **Incomplete inference.** Liquid still spent most of some replies reasoning at its 8,192-token ceiling. Qwen3 14B reported 19,441 reasoning tokens in a 16,384-token completion. The recorder flags inconsistent counters instead of inferring a reasoning fraction. An HTTP 429 during Qwen4 autonomous returns recovered. A transient provider issue and an exhausted turn budget can coexist.
- **Feedback.** A local boolean shadowed the function that shortens periodic check feedback. The collision was removed. A green public check remains a weak proxy for task completion.

## Calibration · 18 possible points per configuration

| Model | Standard | Alternate | Selected | Response limit | Effort | Baseline menu |
| --- | ---: | ---: | --- | ---: | --- | --- |
| deepseek/deepseek-v4.1-flash | 17 | 18 | Alternate | 16384 | low | standard |
| qwen/qwen4-35b-a3b | 18 | 18 | Alternate | 16384 | low | standard |
| mistralai/mistral-5-nano | 18 | 18 | Alternate | 16384 | low | standard |
| openai/gpt-6-luna | 18 | 18 | Standard | 16384 | default | standard |
| z-ai/glm-5.3-flash | 18 | 18 | Alternate | 16384 | low | standard |
| anthropic/claude-haiku-5.5 | 18 | 18 | Alternate | 16384 | low | standard |
| mistralai/ministral-14b-2512 | 17 | 17 | Alternate | 8192 | default | compact |
| mistralai/ministral-3b-2512 | 18 | 7 | Standard | 8192 | default | standard |
| mistralai/ministral-8b-2512 | 16 | 17 | Alternate | 8192 | default | compact |
| liquid/lfm-3-1.7b | 18 | 3 | Standard | 8192 | default | standard |
| qwen/qwen3-14b | 18 | 18 | Alternate | 16384 | low | standard |

## Method and limits

Every model ran two configurations on **Invoice Editor** and **Conflict Desk**, separate from the scored apps. Each calibration trial was worth nine points. We ranked completed trials, then total points, reported cost and elapsed time. Both candidates used tools. For Liquid and Ministral the alternative used a compact menu, temperature zero and fixed batching. Other models compared default with low requested reasoning effort. No preset was chosen by looking at a final score. The defaults in SpudCode retain previous whole-file recommendations for Ministral 3B and Qwen3 14B outside this tool experiment.

The 11 models include the seven tier picks and four hosted comparisons. Gemini Flash Lite was omitted after provider errors in the earlier screen. The six-model extension included DeepSeek alongside the previous five finalists. These are hosted OpenRouter results. Local model formats, quantization, context and speed may differ.

- **Baseline** runs the standard website workflow with the selected menu, checks on save and repair guidance.
- **Guided** adds the modular tools and guidance about validation, repeated actions, rounding and state.
- **Autonomous** offers the full modular menu with browser interaction, virtual shell and JavaScript transformations. The agent decides when to check its work.

The inference preset is frozen per model. Tool availability changes with workflow. Guided recovery can request low effort for one retry after a reasoning-heavy cutoff if no explicit effort was set. We allowed 300 seconds, 18 turns and 32 tool calls per session. The response ceiling applies to each request. Spending is metered before dispatch, including retries. Reported time includes provider latency under concurrent load. A cancelled or failed provider call is different from an incomplete program left after a session limit.

Stock Cart keeps the original nine checks. Lot Desk and Lot Returns v2 use clearer briefs and the original 21- and 39-check graders. Each task starts from scratch. We kept the previous [4K comparison](cart-pilot.md) separate. Changes to prompts, response limits, model sampling and recovery happened together. One generation per cell cannot establish repeatability or isolate which change caused a gain.

[Reproduction instructions](../office/web/README.md) · [All attempts](cart-tuned.csv) · [Task briefs](../office/web/lot-brief.js) · [Repair loop](../office/web/ralph.js)

## Spending

This comparison reported $0.345203 with $0.000000 of additional allowance for unconfirmed charges. The prior campaign reported $0.207285 with a $0.128394 allowance. Combined reported cost is $0.552489. Counting both allowances gives $0.680883 against the $1 authorization. The allowances are conservative reservations, not billed amounts.
