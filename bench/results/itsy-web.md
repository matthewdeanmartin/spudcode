# Itsy recovery on ten office websites

[Attempt data](itsy-web.csv) · [Experiment runner](../office/web/itsy.js) · [Original hypotheses](../../spec/archive/itsy_parity.md)

**The full set of helpers scored 226/261 versus 205/261 for the tuned baseline. We cannot attribute that gain to the helpers.** Ministral 3B accounted for a 23-point gain without receiving a single new hint. The other two models together lost two points.

[Open passing websites](https://spudcode.local/#/analytics/recordings?source=Campaign%20%C2%B7%20Itsy%20%C2%B7%20D%20%C2%B7%201ZtEoz&evidence=websites) in the original local installation. The four campaign names are Itsy · A through D · 1ZtEoz.

## Results

Each row covers the same 29 model and website pairs. Wins, losses and ties compare scores against A. Time sums the agent sessions, which ran concurrently. Costs here cover only matched grades.

| Round | Checks / 261 | Perfect sites | Wins / losses / ties | Input tokens | Output tokens | Seconds | Reported USD |
|---|---:|---:|---:|---:|---:|---:|---:|
| A · Tuned baseline | 205 | 12/29 (41%) | — | 467,295 | 61,699 | 841 | 0.015710 |
| B · Edit feedback | 202 | 14/29 (48%) | 5 / 9 / 15 | 348,697 | 63,290 | 897 | 0.014235 |
| C · Also catch promises | 211 | 15/29 (52%) | 8 / 7 / 14 | 402,885 | 50,377 | 757 | 0.015178 |
| D · Also catch cycles | 226 | 14/29 (48%) | 10 / 6 / 13 | 343,762 | 48,119 | 743 | 0.014698 |

| Model | A | B | C | D | New feedback seen in B, C or D |
|---|---:|---:|---:|---:|---|
| Ministral 3B, out of 81 | 52 | 63 | 60 | 75 | None |
| Ministral 8B, out of 90 | 85 | 85 | 84 | 83 | Patch diagnostics in three attempts |
| Mistral Nemo, out of 90 | 68 | 54 | 67 | 68 | Format feedback in 26 attempts, including cycle feedback in three |

D gained five perfect sites and lost three. The losses were Ministral 8B on mail preview and pagination, and Nemo on mail preview. Only Nemo received new feedback in those three attempts. The first reply differed across conditions in 10 of 29 groups, before any helper could intervene. A shared seed did not remove sampling or serving variation.

**Patch repair.** Six of ten rejected patches were followed by a saved change to the same file within two replies. A and D encountered no rejected patches in matched grades, so there is no comparable baseline repair rate. A separate offline replay of 17 rejected edits from the earlier Golden Potatoes campaign found 11 likely matches, four ambiguous locations and two repeated exact matches. Replay tests the diagnosis only.

**Premature exits.** The promise redirect never fired. C's lead in perfect sites cannot be credited to it. Test it on follow-up requests where a working starter already passes basic checks.

**Whole-file recovery.** Nemo ended with an invalid reply format on six tasks in A and four in D. Its total score stayed flat. In round B on smart search, the browser reported a failing interaction. Nemo introduced its revised files with explanatory prose. The next input showed the formatting error and lost the browser failure. It alternated between these failures for six replies. A focused next test would preserve the last failing check until a changed revision replaces it.

## Coverage and spending

The run took 15 minutes 25 seconds for 36 calibration attempts, 120 comparison attempts and four retries. OpenRouter reported $0.08302 in usage. The guard counted $0.15453 against $0.25 after allowing for six unpriced calls. A missing price is not an observed charge.

Four comparison attempts ended with a provider error before a first usable reply. Three recovered on one retry. The remaining missing grade was A on Ministral 3B pagination. We excluded that pair from all four comparison rows. All 160 recordings are represented in the CSV. The raw recordings stay local.

## Choosing the baseline

The first 36 attempts compared editing methods on four separate tasks. Each model tried an expense splitter, ticket queue, invoice editor and leave tracker. We kept the temperature from prior tuning. None of these OpenRouter models advertised a reasoning-effort setting. Every condition had the same 4,096-token output limit per reply.

| Model | Temperature | Standard tools | Compact tools | Whole files | Selected |
|---|---:|---:|---:|---:|---|
| Ministral 3B | 0 | 28 | 31 | 29 | Compact tools |
| Ministral 8B | 0.2 | 35 | 33 | 33 | Standard tools |
| Mistral Nemo | 0.2 | Incomplete | 21 | 30 | Whole files |

Scores are out of 36. One Nemo request failed with HTTP 400. Incomplete settings were ineligible. We ranked by total checks, then perfect sites, cost and speed. We retained the prior preset unless the winner gained at least two checks or one perfect site. These choices apply only to this experiment. Four calibration sites are too few to establish a new shipping default.

## What changed

Each condition used the same ten [Golden Potatoes websites](gold-web.md). Each website earned up to nine points for files, controls, layout and six interactions. A perfect site passed all nine. Public checks informed repairs. Private interactions graded the final revision.

- **A** used the existing harness with the calibrated settings.
- **B** added feedback for rejected edits. Standard tools can show where an exact patch differs from the saved file. Compact tools omit patching. Both tool menus can show a valid argument shape sooner. Whole-file mode can point out the line where an invalid filename or code fence prevented saving.
- **C** added one redirect for short promises to edit when nothing changed. In whole-file mode this replaces the generic format reminder.
- **D** added repeated probe detection, reminders for repeated failing file versions and shorter unchanged numbered reads where the original is still visible. Browser file reads lack the numbered range interface, so the shorter read path is covered by offline tests.

The runner rotated A–D order and used a shared seed per task. Ministral requests went to Mistral and Nemo requests to Io Net. Each task ran in the browser sandbox with at most 18 turns, 32 tool calls and 180 seconds. No extra model was called to diagnose failures. Hints and retries still consume tokens within those limits.

The independent unit of comparison is a model and website pair. We compare the same pairs in all four rounds. An unavailable provider response has no grade. A delivered site that failed all nine checks has a real zero. The CSV includes original attempts and identifies retries separately.

