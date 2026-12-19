# Bayesian tuning for 20 small OpenRouter models

[Open passing websites](https://spudcode.local/#/analytics/recordings?source=Campaign%20%C2%B7%20Bayesian%20web%20presets%20%C2%B7%20jvaP4D&evidence=websites) · [All graded recordings](https://spudcode.local/#/analytics/recordings?source=Campaign%20%C2%B7%20Bayesian%20web%20presets%20%C2%B7%20jvaP4D) · [Model results](web-preset-results.csv) · [All attempts](web-preset-attempts.csv) · [Shipped website presets](../../src/spud/website-presets.json)

Nine website recommendations changed. The strongest evidence for sensitivity to settings came from Granite 4.2 8B and Command R7B. Granite switched from whole files to tools and Command went the other way. Qwen3 14B finished all four sites in 41 seconds instead of 162 while gaining two checks.

Across the 18 models with complete validation results on both sides, the original settings scored 189/324 and the selected alternatives scored 205/324. That includes regressions. Two Llama models lacked a complete validation baseline. Each model had one attempt per setting and site except for the explicit confirmation. Provider variation and generation randomness can affect these results. A second independent evaluation would be required to estimate the benefit of shipping only the winners.

## Website recommendations

The range uses each model's valid two-site search totals. Validation compares the original and selected settings on the other two sites. Scores in both columns are out of 18. Seconds are totals across all four sites. A blank sampling parameter uses the provider default.

| Model | Search range | Validation | Seconds | Editing | Temperature | Top p | Adaptive batching |
|---|---:|---:|---:|---|---:|---:|---|
| Granite 4.2 8B | 0–18 | 0 → 9 | 374 → 294 | Tools | 0.2 | | On |
| Command R7B | 8–16 | 6 → 12 | 206 → 96 | Whole files | 0 | 0.85 | |
| Ministral 3B | 13–18 | 9 → 13 | 208 → 111 | Whole files | 0 | | |
| Ministral 14B | 10–18 | 13 → 17 | 96 → 42 | Tools | 0 | | Off |
| Qwen3 14B | 9–18 | 16 → 18 | 162 → 41 | Whole files | 0 | 0.9 | |
| Qwen3.5 9B | 0–17 | 14 → 16 | 54 → 21 | Tools | 0 | | Off |
| Gemma 3 4B | 13–16 | 6 → 8 | 190 → 132 | Whole files | | 0.95 | |
| Phi 4 | 0–18 | 12 → 13 | 72 → 63 | Whole files | | 0.95 | |
| Nova Micro | 14–17 | 15 → 16 | 51 → 22 | Tools | 0 | | Off |

Website defaults apply to the exact hosted IDs on Interactive website projects. Project pins and exact user preferences take precedence. The benchmark setup offers a separate Website preset selector. Other project types retain their previous defaults.

## Selection policy

No model had perfect scores under every tested configuration. Four configurations each achieved 18/18 on the search sites for Granite and Bonsai. Bonsai's alternative subsequently fell from 11 to 7 on validation. Many equally good search scores are weak evidence for adopting a particular configuration.

For this campaign, an accuracy recommendation requires better validation and higher total points across all four sites. A tied total can qualify on efficiency when validation holds or improves, either cost or time falls by 25% or more with savings on at least three sites, and the other measure rises by at most 10%. Nova Micro tied at 32/36, with $0.00254 versus $0.00067 in reported charges. These thresholds were chosen during review. A failed confirmation or a validation total of six or less blocks promotion. Two sites together offer six structural points, so exceeding that threshold demonstrates at least one working interaction.

Reka Edge gained only a layout check. Ministral 8B initially passed all four sites but scored 7/9 on its Stock Cart repeat. Gemma 3 12B scored 14/18 versus 11/18 with the alternative. All three kept their prior settings. Liquid 1.7B ended 22 attempts at the 4,096-token response cap and encountered two request errors. No recommendation should be inferred for larger budgets.

## Method and budget

The [panel](../office/web/preset-panel.json) favors inexpensive small chat models, including weaker performers in prior campaigns. The two Nova models have no assumed parameter count. This is a selected cohort, and model size alone does not determine performance.

| Existing three-file website | Role | Perfect in prior 20-model run | Perfect this campaign |
|---|---|---:|---:|
| Privacy · reveal a masked code | Search | 14/20 | 113/174 |
| Page Files · paginate a list | Validation | 12/20 | 14/39 |
| Smart Search · filter and cycle through results | Search | 8/20 | 31/183 |
| Stock Cart · enforce inventory and checkout | Validation and confirmation | 6/20 | 3/40 |

Browser sandbox only. Up to six concurrent models. Each attempt received 180 seconds, 18 turns, 32 tool calls and 4,096 tokens per response. The baseline used the prior recommended editing mode or tools when available, whole files for text-only models, and temperature 0.2. Four initial candidates preceded a categorical TPE search over protocol, adaptive batching, hints, temperature and top p. Text-only models varied sampling. Shell choice and periodic Docker checks were excluded.

Up to ten candidates per model. The first perfect search pair after five complete candidates could trigger early validation. Validation never entered the TPE density estimates. A second 9/9 on Stock Cart after four perfect sites would stop that model. No model met that condition. Early validation took slots otherwise available for candidate trials. Gemma 3 12B stopped on three empty tool-mode attempts, then used the remaining allowance for whole files only. Invalid attempts count toward the cap and are excluded from scoring.

464 of 480 attempts ran in 42.1 of 100 authorized minutes. 28 were ungraded and 161 of 436 graded attempts passed all checks. OpenRouter reported $0.32451 against a [$0.92 estimate](web-preset-estimate.csv). The budget guard counted $0.84530 toward the $2 ceiling including conservative reservations for 26 requests without cost reports. The actual invoice may differ. No settings were selected by reducing the response limit.

