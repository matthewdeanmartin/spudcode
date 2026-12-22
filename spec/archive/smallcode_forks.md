# SmallCode fork survey

**December 19, 2026.** [All 153 fork listings](smallcode_forks.csv) · [Upstream](https://github.com/Doorman11991/smallcode/tree/624970c) · [Earlier Itsy review](itsy_parity.md)

I would inspect **ghtkuhn**, **mebassett** and **fredespi** first. For a Qwen-specific problem, add **rancidone**. I inspected source and tests from Git objects without installing or running fork code. These are candidate interventions. I found no comparable evidence that they improve SpudCode's website scores.

## What is worth trying

| Source | What the fork does | SpudCode experiment |
|---|---|---|
| [ghtkuhn · validate before saving](https://github.com/ghtkuhn/smallcode/commit/9c76a06) | Prepares a proposed file, parses it, and commits only a valid candidate. Includes tests covering the executor and validators. | Protect a previously parseable app.js from a broken replacement. Keep the candidate and diagnostic available for repair. Never make the model reconstruct its rejected work from a line number alone. Compare against our current save-then-diagnose policy. |
| [mebassett · invalid-only turns](https://github.com/mebassett/smallcode/commit/0ed00db) | When every call fails argument validation, removes that exchange from the next model input and supplies a concise correction. | Keep the complete recording. Omit an exchange from inference only when every call failed before execution. Preserve mixed batches and successful results. Compare valid next calls, input tokens and final scores. |
| [fredespi · read guard](https://github.com/fredespi/smallcode/commit/4074fe5) and [repeat window](https://github.com/fredespi/smallcode/commit/bba85a9) | A single minified line bypassed the read limit. Two repetition detectors needed more text than the buffer retained. Both changes include regression tests. | Reproduce with a one-line JS file. Our [numbered reader](../../src/spud/explore.js) allows its first line past the limit. Preserve a way to retrieve the omitted text. Check every detector against the maximum evidence it can actually see. |
| [rancidone · malformed writes](https://github.com/rancidone/smallcode/commit/28b8d18) and [ghtkuhn · XML](https://github.com/ghtkuhn/smallcode/commit/5ba5998) | Recover a narrowly shaped write_file payload with unescaped quotes, or Qwen function and parameter tags. | Test on recordings first. Require one unambiguous parse, an offered tool, a permitted path and ordinary argument validation. Reject prose examples and ambiguous source escapes. |

**The cheapest lead is already in this tree.** [shuff57's work merged upstream](https://github.com/Doorman11991/smallcode/pull/97). SpudCode has the same [friction analyzer](../../src/plugins/friction_analyzer.js) as upstream. It counts repeated prompts and runs of failed calls against the same file. Its legacy trace format needs adapting to SpudCode events. Use the deterministic counts to rank problems before asking a model to suggest fixes.

## Evidence from existing recordings

I scanned 1,311 local graded website recordings, including repeats across harness versions and settings. The counts are per attempt and can overlap. Older harnesses did not necessarily record the same fields.

| Signal | Attempts | Below 9/9 |
|---|---:|---:|
| A turn rejected all requested calls before dispatch | 25 | 18 |
| A changed file triggered a syntax diagnostic | 32 | 28 |
| Same, after a previous save of that file without a syntax flag | 9 | 8 |
| Text resembling a write_file payload that did not parse as standalone JSON, without a native call | 6 | 6 |
| Qwen XML function followed by a parameter tag | 0 | 0 |

The six text replies are screening hits. Prose and fencing can also prevent standalone JSON parsing. The earlier save in the nine syntax cases is a proxy, not proof of a working revision. These are opportunities for diagnosis, not estimates of recoverable points. Whole-file replies already omit earlier invalid replies and have no tool schema. For that path, the [Itsy experiment](../../bench/results/itsy-web.md) suggests keeping the latest failing browser check visible through a formatting correction.

## Other repositories

- [Itsy](https://github.com/jukefr/itsy/tree/5322136) is a GitHub fork and a Rust port. Its 208 commits outside upstream share a common ancestor with SmallCode.
- [Kothulhu94](https://github.com/Kothulhu94/smallcode/tree/66415cd) has 27 unmatched non-merge patches. The [loop monitor](https://github.com/Kothulhu94/smallcode/blob/66415cd/src/governor/sentinel_loop.js) ranks competing warnings. I found the module and tests but no caller in its bin or src trees. Its [Gemma profile](https://github.com/Kothulhu94/smallcode/blob/66415cd/profiles/Gemma-4-8Vram.toml) records stop sequences and runtime cache settings. Treat them as configuration examples.
- [Shrivastava-Aditya](https://github.com/Shrivastava-Aditya/smallcode/commit/870da2c) checks boolean expressions with an optional external engine. Interesting for eligibility rules. It cannot verify that a website implements the intended policy.
- [Hashi1zume](https://github.com/Hashi1zume/smallcode/commit/08ba3cd) and [fredespi](https://github.com/fredespi/smallcode/commit/b7ac477) address the same memory storage mismatch. [TheArchitectit](https://github.com/TheArchitectit/smallcode/commit/c37df51) focuses on provider plugins. [123qwe33](https://github.com/123qwe33/smallcode/commit/16e596d) and [jba-eng](https://github.com/jba-eng/smallcode/commit/5196b7f) focus on editor integration. [muzaffermahi's retrieval work](https://github.com/Doorman11991/smallcode/pull/64) was substantially merged upstream.
- Outside GitHub's fork list, [Step](https://github.com/kill-2/step) describes a Go port and [Smallcode Studio](https://github.com/qutechoi/0531-smallcode-studio) a review console. Neither was a priority for browser recovery.

## How the inventory was counted

GitHub's [fork listing](https://github.com/Doorman11991/smallcode/forks) returned 153 entries. Three returned 404 on follow-up. I compared all 230 visible branch heads across 150 reachable repositories with the history of all ten upstream branches. 132 repositories had only upstream history. Of the 18 remaining, seven had extra history only on side branches. The CSV counts distinct commits outside upstream within each repository, including merges. Counts can include rebases or duplicate work between forks.

Patch comparison matters. All 159 non-merge commits in darsrc's divergent history matched upstream by Git patch ID. In Kothulhu94's history 145 of 172 matched. HibiscusRodent's rewrite added configuration and notes. The inventory also includes dependency updates, installation changes and the earlier matthewdeanmartin fork used to develop SpudCode. Independent ports and deleted branches cannot be exhaustively enumerated through the fork listing.
