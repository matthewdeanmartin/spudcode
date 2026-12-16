# Ternary Bonsai 2 9B investigation

We ran one fully recorded OpenRouter attempt per task at spud-s43 with guided templates, adaptive batches and no automatic skill injection. Each reached 24 turns. Reported spend was $0.03609. The same four programs and the 13 older submissions were regraded in Docker. All 17 reproduced their original scores. An earlier TDD Kiosk attempt had no submission.

| Task | Original grade | Seconds | Saved edits | Test edits | Failure evidence |
|---|---:|---:|---:|---:|---|
| Second Date | 0/9 | 97 | 11 | 8 | The task supplies weights on stdin. The program unpacked an empty command line default and crashed before scoring. |
| Kiosk | 0/9 | 165 | 8 | 5 | The store exported getPosts instead of posts. The tests imported nonexistent names from node:test. |
| Password | 9/9 | 105 | 11 | 5 | The private grader passed even though three public test runs failed. The older attempt scored zero with no argument definitions. |
| Reader | 4/9 | 255 | 8 | 6 | Loading looked up the save argument. The code depended on a working-directory option. Two requests supplied a test path as the gate name. |

## Was the high score real?

The old single-file agent completed Second Date in one save and passed 9/9. The Skills submission correctly calculated all eight final scores. It ignored a blank guess, printed invalid responses out of order and printed BEST on early EOF. Those are the two lost transcripts. The other four conditions scored 1, 0, 0 and 0. The high grades reflect working code on these fixtures. Six different conditions cannot quantify the probability of reproducing a success with the same settings.

## Tool evidence

At the baseline, node scripts/audit-tools.cjs found 2,388 requests in the local cohort archive. Only 474 retained arguments. Among failed calls, 51 reported missing patch anchors, 24 a missing python executable, eight missing diff headers, six a missing path and five an unknown gate. Counts are occurrences, not independent sessions. No raw arguments survive for the four missing-content errors. Do not claim an alias would have fixed them.

The fresh Kiosk patch supplied old_str and new_str without path. Its exact import line occurred only in the test. Repairing the target would still leave a bad import. In the reader trace, tests/test_cli.py named the configured test path and unambiguously requested the tests gate. These are two distinct regression fixtures. Stale patches need a targeted reread unless an exact unique match can be proven.

Reproduce with the private recordings and node scripts/inspect-bonsai.cjs v1. Use Analytics → Recordings on the installed app to review the source and individual checks. Historical public replays have fewer fields.

## Sprint 46 calibration

On the frozen baseline, v2 kept the generator at 9 and reduced the reader from 4 to 1. Only the partial last page passed. The reader no longer gets credit for invalid inputs and empty output without a matching working page request. The two deliberately useless controls fell from 4 and 3 to zero. Reference programs still passed 9/9. Run node containers/smoke-cli.js for these controls. Existing pilot reports and transcripts keep their original grades.

## Sprint 47 comparison

Same model, app prompts, guided templates, tool and time limits. Each CLI score below uses v2. The measured build is spud-s47. All eight attempts reached the 24-turn budget.

| Task | S43 | S47 | Seconds before → after | What happened in the second attempt |
|---|---:|---:|---|---|
| Second Date | 0 | 0 | 97 → 128 | A startup problem was fixed, but the loop shadowed a coefficient and printed BEST twice without the per-turn scores. |
| Kiosk | 0 | 9 | 165 → 157 | The first store write passed every storage check. The model's test suite failed. Browser behavior remains ungraded. |
| Password | 9 | 0 | 105 → 192 | Argument parsing never registered the options. The program tried to access the missing classes attribute. |
| Reader | 1 | 0 | 255 → 159 | The program used save_name without defining it. The model later tried to clear /tmp while searching for files inside the disposable worker. No host folder was mounted. |
| **Total** | **10** | **9** | | One observation per cell. |

Reported costs were $0.03609 before and $0.03223 after. The biggest swing came from the first implementation writes. The working store was saved before any environment hint arrived. The candidate never triggered argument repair during these four attempts. Live scores give no evidence for or against permissive parsing. Use repeated seeds or paired tool-call replays to evaluate that feature separately.

The archive audit after both batches saw 2,468 calls, 554 with recorded arguments. Replaying the validator offline on failed requests with known project state identified three recoverable gate requests and one unique patch target. This measures the ability to construct a valid call, not whether its content was correct. A full-file replacement sent as a patch without old_str was ambiguous and should be retried with write_file. The follow-up adds that suggestion, more specific shell hints and clearer Python exception details without a further paid run.

Use Analytics → Data → Bonsai study → Recordings to inspect the eight reviewed replays. The public copies omit source, raw arguments and model output. The installed app can open matching local evidence. To regenerate with private data, pass the two batch directories in order to node scripts/bonsai-results.cjs.
