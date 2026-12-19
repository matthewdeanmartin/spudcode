# Website presets by reasoning effort and tool menu

[Passing websites](https://spudcode.local/#/analytics/recordings?source=Campaign%20%C2%B7%20Reasoning%20and%20tool%20menus%20%C2%B7%20FFFDmc&evidence=websites) · [Graded recordings](https://spudcode.local/#/analytics/recordings?source=Campaign%20%C2%B7%20Reasoning%20and%20tool%20menus%20%C2%B7%20FFFDmc) · [Settings and comparisons](reason-menu-models.csv) · [Attempt details](reason-menu-attempts.csv) · [Website presets](../../src/spud/website-presets.json)

Five of twelve eligible models earned a change. Granite 4.2 8B had the strongest evidence for reducing reasoning effort. Four models benefited from a smaller tool menu. Nova Micro lost six points with the same menu change.

## Recommendations

Each score covers the same four websites, with nine checks per site. Times and costs below use matched attempts and exclude confirmation runs. Defaults refer to the settings from the [previous website search](web-presets.md). Each baseline was rerun in this campaign.

| OpenRouter model | Setting changed | Score out of 36 | Validation out of 18 | Agent seconds | Reported USD |
|---|---|---:|---:|---:|---:|
| Granite 4.2 8B | Low reasoning | 18 → 36 | 9 → 18 | 311 → 84 | 0.00612 → 0.00156 |
| Mistral Nemo | Compact tools | 21 → 25 | 7 → 10 | 75 → 74 | 0.00090 → 0.00060 |
| Nova Lite | Compact tools | 29 → 32 | 13 → 16 | 69 → 29 | 0.00473 → 0.00112 |
| Qwen3 VL 8B | Compact tools | 31 → 34 | 13 → 16 | 196 → 85 | 0.01224 → 0.00331 |
| Ministral 14B | Compact tools | 35 → 35 | 17 → 18 | 148 → 44 | 0.00646 → 0.00139 |

The other seven stayed on their previous settings. Qwen3.5 9B rose from 32 to 36 but scored 6/9 on the Stock Cart repeat. Bonsai went from 34 to 29 and Nova Micro from 32 to 26. Qwen3 14B tied on validation and took longer. Liquid 1.7B, Reka Edge and Llama 3.1 8B lacked a complete comparison after request errors.

## What used the output allowance?

Out of 602 recorded provider requests, 41 finished with a length cutoff. On 35 of those, the provider counted all 4,096 tokens as reasoning. Liquid accounted for 25 of the 41 cutoffs. The [OpenRouter reasoning documentation](https://openrouter.ai/docs/guides/best-practices/reasoning-tokens) explains how the allowance is shared. The attempt CSV reports non-reasoning output as completion tokens minus reasoning tokens, including tool arguments. A blank means the breakdown was incomplete.

Granite's four baseline websites on CoreWeave used 37,407 reasoning tokens and 1,287 other output tokens across multiple requests. Low effort reduced reasoning to 3,879 tokens and allowed 3,033 other tokens. Cutoffs fell from four to zero. Granite passed Stock Cart again on confirmation.

Low effort did not always reduce thinking. Qwen3.5 started with zero reported reasoning tokens at default effort, and low enabled thinking. Liquid requires reasoning. It still hit six length cutoffs across three valid low-effort search attempts. Its default also hit six across three. None scored any points. This experiment fixed the token allowance, so it cannot estimate how much a larger cap would help.

## Method

The 20-model panel had 12 models with an applicable control. Eight used whole-file editing and advertised no effort control. Eleven eligible models used tools, five advertised reasoning, and four supported both. The experiment enumerated each small supported grid. Effort choices were default, low and off, substituting high for off where reasoning was mandatory. The compact menu kept read_file, write_file and run_tests. Standard also offered list_files and patch. Both could receive debugging tools on failure. Editing protocol, sampling, batching and hints remained fixed per model.

Privacy and Smart Search selected the highest-scoring alternative with ties broken by time and then cost. Page Files and Stock Cart were withheld for validation. The original and selected settings had to complete all four sites. A gain required more points on validation and overall. For a tied total, the prior efficiency rule required at least 25% savings on one measure, improvement on at least three sites, no more than 10% regression on the other measure, and no validation loss. A perfect finalist was eligible for an extra Stock Cart check. A failed confirmation blocked promotion. Most cells have only one observation, so provider speed and sampling variation remain potential confounders.

In 33 matched search pairs across models and effort levels, compact scored 246/297 versus 227/297 for standard. Total agent time rose from 547 to 951 seconds. In 16 matched default/low effort pairs, low scored 124/144 versus 111/144 and took 341 versus 633 seconds. These pairs share models and tasks, and measure search performance only.

All 131 attempts ran in the browser sandbox with 180 seconds per attempt and 4,096 output tokens per request. Ten attempts were ungraded. Three validation failures with provider code 502 were retried once and the original recordings retained. Of 121 graded attempts, 58 passed all checks. Wall time was 20.6 minutes. OpenRouter reported $0.15893. The budget guard counted $0.39807 including reservations for 12 calls without confirmed usage, under the $2 and 60-minute limits. The provider invoice may differ.

