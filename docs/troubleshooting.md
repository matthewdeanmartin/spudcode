# Troubleshooting

Start with the first failing step. Keep the terminal open while you test. Record the exact error and the selected environment before restarting.

## The app will not open

- **npm tries to reach a registry.** Stop the launcher. Check the [offline package inventory](./offline.md#start-on-the-disconnected-machine). Restore the complete staged tree including hidden files. Running setup again on the target can replace the installed dependencies.
- **The launch link expired.** The initial link works once for two minutes. Use the same browser profile as the connected tab. If needed restart the server and use its new link. Save temporary work first.
- **Only practice tools appear.** The public demo opens on Home. Launch your installed copy and use the private address printed in the terminal.
- **Help works but a video fails.** Open the handbook with `node scripts/handbook.cjs`. Check that the matching WebM and PNG are in `docs/public/media`. Restore missing files from the same release.

## The model does not edit

1. Preview the starter **Interactive form**. A successful preview isolates the problem from basic browser rendering.
2. Check **Settings → Providers**. Confirm the server is running on this machine and the numeric loopback address includes the port and ends in `/v1`. Select a model that supports tool calls.
3. Check the session's model and workflow. **Investigate** preserves files. Switch to **Guided checks** for edits.
4. In [Session viewer](./sessions.md), inspect the first tool call, arguments and result. A wrong path calls for a corrected request. A missing tool calls for checking the project type and tool menu.

## Checks fail or disappear

| Symptom | Next check |
| --- | --- |
| JSON examples rejected | Each row needs an input and an output. Quote text and wrap array inputs in their own brackets. [See examples](./author-projects.md). |
| A passing result is stale | Rerun checks against the current files and examples. Inspect the saved recording for earlier evidence. |
| Browser runtime unavailable | Check the local packages with `npm run verify:packs`. Restore the locked dependencies from your offline media. |
| Python or WebAssembly unavailable | Verify the full staged dependency set. The minimal launcher supports JavaScript and websites. |
| A session switch did not undo edits | Sessions share project files. Review revisions before restoring a previous copy. |

Before sharing a diagnostic export, check prompts, outputs, local paths and files for private information. Never include a launch link or provider credentials.
