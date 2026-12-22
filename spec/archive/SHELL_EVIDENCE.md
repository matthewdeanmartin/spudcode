# Sprint 50 · How models use the shell

Snapshot of the installed SpudCode archive, 16 December 2026. Open [Analytics → Tool outcomes](https://spudcode.local/#/analytics/tools) on the recording machine. The report is observational. No permissions, tool routing, grades or model prompts changed.

## What we can measure

151 completed benchmark recordings across four challenges and multiple harness versions have distinct session identities. They contain 2,468 tool results. In 62 runs a bot used Bash at least once. Counting each tool result once gives 240 successful exits out of 467 Bash calls (51%). Only explicit Bash calls count. Tools such as run_tests can use a shell internally. Counting them again would distort the comparison.

| Model | Runs using Bash / runs | Exit zero / calls | Mean per run | Review zero exits | Python -c OK / calls (runs) |
|---|---:|---:|---:|---:|---:|
| Ternary Bonsai 2 9B | 18/22 | 72/142 | 55% | 7 | 13/14 (5) |
| Ministral 3B | 13/15 | 29/110 | 33% | 1 | 7/18 (3) |
| Granite 4.2 8B | 10/14 | 53/91 | 59% | 0 | 11/16 (4) |
| Qwen3.5 9B | 9/14 | 57/70 | 75% | 5 | 12/14 (5) |
| LFM 3 1.7B | 5/14 | 19/28 | 72% | 0 | — |
| Ministral 8B | 2/15 | 2/14 | 54% | 0 | — |
| Ministral 14B | 4/14 | 7/11 | 77% | 1 | — |
| Qwen3 14B | 1/14 | 1/1 | 100% | 0 | — |
| Gemma 3 12B | 0/15 | — | — | — | — |
| Qwen3 VL 8B | 0/14 | — | — | — | — |

Mean per run averages the success rates of runs using Bash. A dash means no observations. Ministral 8B's 14 calls came from just two runs. One long run can dominate. Challenge mix also matters. Kiosk had 79/204 zero exits, Second Date 91/150, reader 39/57 and password generator 31/56. The same model selects its own tools, and hard problems invite diagnostic calls. These figures cannot tell us what would happen if we removed a tool.

The final score and a command's exit status measure different things. Of 35 perfect submissions, 15 used Bash and their calls returned zero 64/106 times. Of 32 scored zero submissions, 19 used Bash and their calls returned zero 64/155 times. Unscored attempts are separate. A deliberately invalid input should often exit nonzero.

Older SmallCode router logs contained another 30 Bash status records without the corresponding command text. Granite returned OK on 11/13, Ministral 14B on 8/10, Bonsai on 2/2 and LFM on 5/5. Keep these outside SpudCode's totals. The paired tasks do not supply comparable Bash traces. No ordinary project chats were mined.

## Failure patterns

The first matching diagnostic in `src/spud/tool-metrics.js` assigns each nonzero or failed call to one bucket. These signals can misrepresent the intent of the command. View individual calls to check them. The command-family filter estimates the first recognized executable and gives npm and npx priority in compound commands. Older records store a prefix of at most 180 characters. 78 calls may be clipped, including 38 inline Python commands.

| Primary signal | Calls |
|---|---:|
| Program or test diagnostic | 73 |
| Failed cd | 36 |
| Missing file or path | 26 |
| Missing python alias | 25 |
| Timeout | 19 |
| Tool name or module used as an executable or package | 15 |
| Other failure | 13 |
| Other missing command | 9 |
| Permissions | 6 |
| Output limit | 3 |
| Bash syntax | 2 |
| **Total** | **227** |

* **Snapshots.** Half of the 36 failed directory changes explicitly targeted a generated /tmp/check-* directory. A fresh worker has a new copy each time. Granite alone had 15 failed directory changes. See [a stale directory](https://spudcode.local/#/viewer/bench/batch-86e20683f4d095b47b8f7170/event/76).
* **Package management.** The package-tool family overlaps the failure table. Only 2/43 calls returned zero. Those two ran npm init and npm uninstall. All 19 timeouts involved npm or npx. Ministral 3B produced 18 in three runs and Bonsai produced one. The family consumed about 277 seconds summed across attempts. Check [one timeout](https://spudcode.local/#/viewer/bench/batch-ade79f0a90d340025f3f9b2c/event/22).
* **Misleading successes.** 14 zero exits contained a strong error signal. These include three TAP outputs with a failed suite and zero tests, and [Bonsai printing the earlier exit code](https://spudcode.local/#/viewer/bench/spud-s47-reader/event/106). A final echo, a pipeline or a Python subprocess probe can report success while the program failed. Sometimes that is exactly what a diagnostic is for. Keep exit status and test evidence separate.
* **Inline scripts.** Python -c had 43/62 zero exits, including two flagged successes. With python3 specifically it was 43/57. The five using python all failed. Node -e had 17/46. These figures describe commands launched through Bash. They do not establish language proficiency or a causal advantage for a standalone Python tool.
* **Other tools.** Read file returned OK 289/290 times and list files 74/74. Of 68 patch failures, 53 missed the exact anchor and seven matched more than once. Of ten unified diff attempts, eight had malformed headers, one stale context and one a length mismatch. All 15 failed memory writes hit the note budget. Of 57 failed writes, 40 were test-first workflow holds. Structured tools also have failure modes.

## What to try next

1. **Make the environment easier to use.** Add an image-level python alias for python3 and verify both in the build probe. Give each isolated project the same working path inside its disposable container. Retain fresh state. Add one short capability line with the working directory, available runners, network policy and ephemeral writes. The harness already has runtime hints for paths, python3, run_tests and node:test. Measure whether the same error repeats after a hint.
2. **Offer direct execution.** Let run accept an argv array and stdin, without shell interpolation. Add a Python snippet tool that writes code to stdin for python3 - with the snapshot, time and output limits. The bot supplies the program and chooses its checks. Keep Bash available for pipes and redirection. When the environment lacks package access, recommend installed alternatives before an install retry. Avoid silent command rewrites.
3. **Test routing.** Randomize the default recommendation for matched model, task, harness version and budget. Compare baseline, environment fixes, and environment fixes plus direct tools. Include a new task. Record independent grades, time to first verified change, repeated launch errors, masked exits, cost, and the number of independent runs. Preserve the option to override the recommendation. Only consider restrictions after repeated, held-out improvements. Prefer structured tests for verification even if a shell probe returned zero.

## PowerShell on Linux

The local core probe found Bash, python3 and Node. It found neither python nor pwsh. The automation image ran a .ps1 file under PowerShell 7.4.19 with Pester 5.7.1. The PowerShell profile already runs scripts with pwsh and tests with Pester. The generic bash tool always uses Bash. There were zero observed PowerShell launches, so run matched PowerShell trials before ranking bots.

Keep an explicit PowerShell snippet runner in the automation image only. Pass script text directly to pwsh with no profile, no interactive prompts and explicit errors. Keep the current non-root user, read-only root, isolated temporary workspace, disabled network, CPU, memory and process limits, and no host mounts or Docker socket. Never fall back to the Windows host. [Docker's security guidance](https://docs.docker.com/engine/security/) describes residual risk. [Microsoft's platform differences](https://learn.microsoft.com/en-us/powershell/scripting/whats-new/unix-support) explain Linux filesystem behavior and why execution policy cannot provide containment. Use Linux tests for portable automation. Treat registry, COM, Windows-only modules, corporate policy and Windows PowerShell 5.1 compatibility as unverified until tested in a dedicated Windows environment.
