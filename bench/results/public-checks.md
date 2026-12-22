# Does another public check help?

[Original attempt data](public-checks.csv) · [Independent replay of all saved sites](public-checks-replay.csv) · [Runner](../office/web/itsy.js) · [Recovery plan](../../spec/archive/HARNESS_IMPROVEMENTS.md)

[Open Round A websites](https://spudcode.local/#/analytics/recordings?source=Campaign%20%C2%B7%20Public%20checks%20%C2%B7%20A%20%C2%B7%20ORIN3Q&evidence=websites) · [Open Round B websites](https://spudcode.local/#/analytics/recordings?source=Campaign%20%C2%B7%20Public%20checks%20%C2%B7%20B%20%C2%B7%20ORIN3Q&evidence=websites)

**The extra check caught five more defects on identical saved files.** In live sessions, the models delivered three more perfect sites with the extra check. Their total score fell by 14 points. The evidence for better detection is stronger than the evidence for better repairs.

## Results

Both rounds used the new recovery logic and all earlier Itsy and SmallCode helpers. A kept the original two public examples. B added [one more public requirement per site](../office/web/invariants.js). Each website still earns up to nine points from the original independent grader. Perfect means all nine checks passed. The table uses replayed grades.

| Model | A points | B points | A perfect | B perfect |
|---|---:|---:|---:|---:|
| Ministral 3B, compact tools | 71 | 69 | 5 | 7 |
| Ministral 8B, standard tools | 83 | 79 | 5 | 6 |
| Mistral Nemo, complete files | 71 | 63 | 3 | 3 |
| Total | 225/270 | 211/270 | 13/30 (43%) | 16/30 (53%) |

Five pairs improved, nine declined and sixteen tied. On the reorder task all three models declined, accounting for eleven points. Two examples of large swings were Ministral 3B on time logging (2 to 9) and the same model on the incident board (8 to 2).

The live grade was 218 for A and 211 for B. One controller navigation timed out before the app loaded, leaving Nemo's privacy site with 1/9. Replaying the exact saved files gave 8/9. The other 59 grades agreed. Local recordings and the original CSV preserve the initial values. The controller now has a separate startup timeout and one retry.

## Replay with the same files

We ran both public policies and the original full grader on each saved website, without any further inference. The original public checks accepted 42 sites. Thirteen of those scored below nine. The extra checks reduced those misses to eight. All 29 perfect sites passed both policies. The five newly detected failures were font preview, search, incident board and two time logs. For example, one time log displayed 1:14 after logging thirteen minutes and undoing, when the previous balance was 1:02. A score below nine may include other defects as well.

Across both rounds, 16 attempts took the shorter recheck path, 12 switched to a different diagnostic, seven staged complete files from commentary, two promoted them, and one restored a stronger partial revision. Counts overlap. These were active in both arms so the experiment cannot isolate their contribution.

## Cost and limitations

The two rounds cost $0.03410 across 473 priced calls and took 6 minutes 43 seconds, under a shared $0.25 and 30 minute cap. All 60 attempts were graded. A used 481,473 input and 56,635 output tokens. B used 481,951 input and 65,099 output tokens. Aggregate attempt time rose from 843 to 1,195 seconds with six concurrent jobs. Docker builds and tests ran concurrently, so latency is noisy.

The runner rotated order and kept initial messages, tool schemas, starter files, calibrated settings and per-task seeds matched for all 30 pairs. Ten pairs already differed on the first response after removing call IDs. These are ten familiar sites and a single paired run. Earlier [fork results](forks-web.md) are historical context. The new public checks are enabled on these ten tasks only. The extra browser checks do not add a prompt or tool schema. More failed checks can still lead to more turns.
