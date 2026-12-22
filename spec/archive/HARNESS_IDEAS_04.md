# Recovering when no tool runs

In [the Gemma password run](https://spudcode.local/#/viewer/bench/suite-password-7) two replies consumed 1,075 output tokens. No tool ran. The second reply named list_files inside a Python block. The first reply was unavailable in that historical archive. The current benchmark runner requests full private inspection already.

## Policy

- Spend no additional tokens on routine onboarding. Use the normal public-check retry when a required change is missing. Explain that the response did not operate the tool. Name an available action and its arguments, using the current schema. Keep a bounded excerpt of the previous assistant message in the retry conversation.
- When the retry itself imitates a tool in text, allow one targeted correction before closing an unchanged scaffold. Stay within the existing turn, tool and time limits. Do not turn ambiguous text into execution. Leave ordinary conversation, successful verification and explicit explanations of blockers alone.
- Preserve the regular score and termination reason. Differentiate zero calls, validation failures, failed execution and unsuccessful public verification. Never claim that an unrecorded response contained code.

## Evidence and budget

Use the existing private response, request, worker and check events. Add compact, allowlisted counts and outcomes for sessions without detailed inspection. Preserve the distinction between zero and unknown in historical replays. Do not copy raw content, paths or arguments into public records. Show errors inline in the existing replay.

Compare starter submission rate, successful invocation after correction, repeated failures, input tokens and score across matched tasks. A helper that increases tool calls without producing more usable edits is not sufficient. Include malformed replies, a provider returning native calls, a legitimate completion and an unchanged scaffold in regression tests.

## Finding from the three live retries

All three first replies contained a standalone `tool_code` envelope with a JSON array of calls. Each used a string-valued `function` and either flat fields or a `parameters` object. Even after a reminder the model often repeated the format. One response copied the tool definitions.

The follow-up repair accepts only the explicit standalone envelope for offered project operations with complete, validated arguments. Reject ambiguous prose, duplicate keys, tool definitions, shell commands and partially invalid batches. Keep ordinary dispatch and permission checks. Where one reply replaces the complete starter, check after the last required write to avoid checking a mixture of new modules and old imports.
