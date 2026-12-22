# Four SmallCode forks on ten office websites

[Attempt data](forks-web.csv) · [Fork sources](../../spec/archive/smallcode_forks.md) · [Runner](../office/web/itsy.js) · [Open passing websites locally](https://spudcode.local/#/analytics/recordings?source=Campaign%20%C2%B7%20SmallCode%20forks%20%C2%B7%20B%20%C2%B7%20raMpNT&evidence=websites)

**No measured uplift.** The combined helpers scored six points lower. Five model and website pairs improved, eight declined and seventeen tied. Only two of the thirty attempts with helpers recorded an intervention. The two largest drops, six points each on mail preview and time logging, had no recorded intervention.

| Model and calibrated editing mode | Baseline points | Combined points | Baseline 9/9 | Combined 9/9 |
|---|---:|---:|---:|---:|
| Ministral 3B, compact tools | 79/90 | 74/90 | 5 | 5 |
| Ministral 8B, standard tools | 85/90 | 77/90 | 7 | 5 |
| Mistral Nemo, complete files in replies | 58/90 | 65/90 | 3 | 2 |
| Total | 222/270 | 216/270 | 15/30 (50%) | 12/30 (40%) |

## What fired

- On ticket routing, Ministral 8B used an unknown patch argument. The harness replaced the rejected exchange in the next prompt with a short correction. The next patch worked. Both runs scored 9/9.
- On task reordering, Ministral 3B twice tried to replace valid JavaScript with an unterminated string. Both saves were blocked. It ran out of turns at 4/9 versus 5/9 for the baseline.
- No XML calls, quote repairs, read limits or repetition redirects were recorded. All three models were from Mistral. The Qwen parser was tested with simulated replies.

## Method and limits

The two local campaigns are SmallCode forks · A and B · raMpNT. Both used the full [Itsy baseline](itsy-web.md), the same ten browser tasks, pinned providers, rotating order and a common seed per task. B added all four forks’ ideas together. Each site earned up to nine points for files, controls, layout and six interactions. The limits were 18 turns, 32 calls and 180 seconds per site.

All 30 pairs matched on initial files, settings, first messages and tool menus. Ten pairs differed on first reply text or requested functions, ignoring call IDs. A single run per condition cannot establish the effect of rare interventions. Two refinements made during the run cover truncated repetitive output and retaining rejected whole-file drafts. Neither path occurred in these recordings.

The run took seven minutes including two retries. One OpenRouter failure and one Windows ledger lock were left ungraded. Both retries succeeded. Reported costs totaled $0.03447 across all attempts. One response lacked a price, so the budget ledger counted its full reservation for a conservative total of $0.04798 against $0.25. The ledger lock happened before dispatch and incurred no additional model request.
