# Which web agents deliver a working app?

OpenRouter pilot · December 20, 2026 · 12 models · 89 attempts · 82 graded

**Luna earned full marks on all nine submissions for $0.01612 reported.** Its baseline solved the hardest task for $0.00192 in 23 seconds. Autonomy produced the same grade for $0.00400 in 47 seconds. I would start with the existing workflow for these from-scratch tasks and offer Luna as a low-cost hosted option when project data can leave the machine.

Qwen4 35B was the cheapest of the five finalists across the nine submissions ($0.00814, four perfect). Haiku had five perfect submissions for $0.03335. GLM Flash ($0.01248) beat Qwen on guided returns, but had three perfect submissions overall. This small sample gives no consistent win over Qwen for a lower total price. Repeated trials would be needed to estimate success rates.

## Matched comparisons

Each row includes only models graded in all three workflows for that task. Perfect means passing every check. Seconds and reported charges are sums across those submissions. The first two tasks have the same 11 matched models. The extension has five.

| Task | Workflow | Perfect apps | Checks passed | Truncated runs | Seconds | USD |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Stock Cart | Baseline | 5/11 | 83/99 | 1 | 357 | $0.021524 |
| Stock Cart | Guided | 5/11 | 75/99 | 1 | 357 | $0.020099 |
| Stock Cart | Autonomous | 5/11 | 74/99 | 2 | 368 | $0.017700 |
| Lot Desk | Baseline | 4/11 | 132/231 | 2 | 715 | $0.036000 |
| Lot Desk | Guided | 3/11 | 86/231 | 5 | 691 | $0.034219 |
| Lot Desk | Autonomous | 1/11 | 60/231 | 6 | 642 | $0.044380 |
| Lot Returns | Baseline | 2/5 | 109/195 | 2 | 200 | $0.010474 |
| Lot Returns | Guided | 2/5 | 117/195 | 1 | 257 | $0.011626 |
| Lot Returns | Autonomous | 1/5 | 39/195 | 4 | 141 | $0.008640 |

**Keep the compact workflow for smaller models.** Neither alternative produced another perfect Stock Cart in aggregate. On Lot Desk, Nano improved from 1 to 21 with the added guidance, then scored zero autonomously. Ministral 14B improved from 5 to 10 with guidance, still well short of a working app. No smaller model passed Lot Desk autonomously.

**Prioritize getting executable code saved.** Of 24 runs ending in truncation, 23 left app.js empty. The response cap makes long tool calls especially consequential. A useful next experiment would compare small incremental writes against the same prompt with more output room. Also, 12 of 34 runs marked `verified` by public checks missed at least one final check. Passing the two examples alone is weak evidence for stateful apps.

Agents attempted 17 shell or transformation calls across the graded runs. None used the new reference or rename tools. The assignments began from scratch, so this pilot gives no evidence about the benefit of refactoring tools on existing code.

## Stock Cart · 9 checks

The familiar benchmark covers delivery and six browser observations. Each cost column below sums reported charges for that model's graded attempts on that task.

| Model | Baseline | Guided | Autonomous | Graded USD |
| --- | ---: | ---: | ---: | ---: |
| qwen/qwen4-35b-a3b | 8 | 9 | 9 | $0.00154 |
| mistralai/mistral-5-nano | 9 | 9 | 0 | $0.00355 |
| mistralai/ministral-14b-2512 | 7 | 8 | 8 | $0.01083 |
| mistralai/ministral-8b-2512 | 9 | 6 | 8 | $0.00387 |
| liquid/lfm-3-1.7b | 0 | 0 | 0 | $0.00608 |
| mistralai/ministral-3b-2512 | 8 | 2 | 6 | $0.00748 |
| qwen/qwen3-14b | 8 | 7 | 7 | $0.00401 |
| openai/gpt-6-luna | 9 | 9 | 9 | $0.00323 |
| anthropic/claude-haiku-5.5 | 9 | 9 | 9 | $0.01096 |
| google/gemini-2.5-flash-lite | 9 | — | — | $0.00067 |
| deepseek/deepseek-v4.1-flash | 9 | 9 | 9 | $0.00457 |
| z-ai/glm-5.3-flash | 7 | 7 | 9 | $0.00320 |

## Lot Desk · 21 checks

Three shared delivery checks plus three independent journeys of six observations. Reservations must respect expiry order, release the original units, round invoices correctly, reject invalid changes atomically and preserve history through undo and redo.

| Model | Baseline | Guided | Autonomous | Graded USD |
| --- | ---: | ---: | ---: | ---: |
| qwen/qwen4-35b-a3b | 21 | 21 | 19 | $0.00395 |
| mistralai/mistral-5-nano | 1 | 21 | 0 | $0.00472 |
| mistralai/ministral-14b-2512 | 5 | 10 | 7 | $0.02255 |
| mistralai/ministral-8b-2512 | 7 | 7 | 7 | $0.02028 |
| liquid/lfm-3-1.7b | 0 | 0 | 0 | $0.00559 |
| mistralai/ministral-3b-2512 | 6 | 4 | 3 | $0.01367 |
| qwen/qwen3-14b | 10 | 1 | 3 | $0.01566 |
| openai/gpt-6-luna | 21 | 21 | 21 | $0.00495 |
| anthropic/claude-haiku-5.5 | 21 | 1 | 0 | $0.01183 |
| google/gemini-2.5-flash-lite | — | — | — | — |
| deepseek/deepseek-v4.1-flash | 19 | 0 | 0 | $0.00724 |
| z-ai/glm-5.3-flash | 21 | 0 | 0 | $0.00414 |

## Lot Returns · 39 checks

Four models passed Lot Desk at baseline. To separate them, this follow-up adds Nano and asks all five to build a fresh app with three additional journeys. Partial refunds must return units to the original lots, recover the right cents across shipments and preserve history when IDs are reused. Qwen's baseline and guided submissions both passed public checks and missed the final four observations of the sixth journey, which combines refunds with undo, redo and branching.

| Model | Baseline | Guided | Autonomous | Graded USD |
| --- | ---: | ---: | ---: | ---: |
| qwen/qwen4-35b-a3b | 31 | 33 | 0 | $0.00265 |
| mistralai/mistral-5-nano | 0 | 2 | 0 | $0.00445 |
| openai/gpt-6-luna | 39 | 39 | 39 | $0.00793 |
| anthropic/claude-haiku-5.5 | 39 | 4 | 0 | $0.01056 |
| z-ai/glm-5.3-flash | 0 | 39 | 0 | $0.00514 |

## Cost and missing data

OpenRouter reported $0.207285 over all attempts. The ledger also counts $0.128394 as an allowance for requests without confirmed billing. That brings the conservative total to $0.335680 against the $1 authorization. The allowance is not an invoice. No requests remain outstanding. The CSV includes all seven ungraded attempts, with blank scores. Costs in the CSV include only reported amounts and reconcile to the ledger within rounding.

## How to read these results

One graded generation per model, task and workflow. All runs used hosted OpenRouter models and a browser sandbox. These timings include provider latency under concurrent load and say little about local quantizations or laptop speed. Only the first seven rows of the two full tables are the [tier picks](../office/web/data-tiers.js). Five additional hosted models competed on the same brief. No selection of best scores.

* **Baseline** uses the existing three-file website workflow, public checks on save, repair feedback and early exit on public success.
* **Guided** adds the modular tool set, including batch edits, file search, range reads, notes and symbol tools. Extra guidance asks for one source of truth, validation before commit, rendering from state, repeated actions and boundary checks. It retains automatic feedback.
* **Autonomous** offers modular tools, sandboxed shell commands, JavaScript transformations and browser interaction from the first turn. The model chooses when to test. It gets the contract and access to public checks without automatic coaching after edits.

All three start from the same starter HTML, stylesheet and empty app.js and task requirements. The baseline explicitly requests `write_file`. The other two ask for the same deliverables and let the model choose its editing tools. These are comparisons of whole workflows. They cannot isolate the effect of the extra prompt alone.

Each session gets 300 seconds, 18 turns, 32 tool calls, at most 4,096 tokens per response and a 64,000-byte guard on serialized messages and tools. The requested temperature was 0.2 where supported. Scores come from running the saved files in an independent browser grader. Truncations, timeouts and exhausted turn budgets keep their actual file grades. For example, Qwen3 14B reached the time limit on the Lot Desk baseline and earned 10/21. A dash marks an ungraded provider failure. Gemini Flash Lite returned a usable grade only on the Stock Cart baseline. Nano's initial route failed and the retry used Mistral's ZDR endpoint.

[Historical Stock Cart results](small-web.csv) used an older public feedback policy. Qwen4 35B and Nano scored 9, Ministral 8B scored 8, Ministral 3B and Liquid scored 3, and Qwen3 14B scored 2. Ministral 14B was absent. The fresh baseline keeps that history out of the paired comparison.

[Runner instructions](../office/web/README.md) · [Browser tasks and grader](../office/web/lot-desk.js) · [Attempt CSV](cart-pilot.csv) · [OpenRouter routing and price controls](https://openrouter.ai/docs/guides/routing/provider-selection)
