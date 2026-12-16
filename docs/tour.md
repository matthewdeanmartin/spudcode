# Watch a run

## Web walkthrough

Create a lunch menu project, inspect the files, find a failed edit in a real benchmark and ask Eliza to review a file. The final sequence uses randomized responses. No model or personal workspace was used to capture the tour.

<video controls playsinline preload="metadata" width="1280" poster="./public/media/home.png" src="./public/media/tour.webm"></video>

[Download the WebM](./public/media/tour.webm) · [Open the interactive demo](https://matthewdeanmartin.github.io/spudcode/)

## Session X-ray

In Workspace, open **X-ray** to search the recorded events, filter by event type and expand the details. The regular conversation hides most diagnostic traffic. Reopen X-ray for an updated snapshot. Use **Manage sessions and transcripts** to inspect earlier conversations.

![Session event inspector](./public/media/xray.png)

Installed sessions record model inputs as incremental messages, model replies, tool arguments and results, Docker commands, exit status and timing. For example, the execution event distinguishes a Bash command from direct file execution. The inspector shows what the harness received. It cannot reconstruct internal provider activity or missing events from older sessions. Temporary workspaces keep the most recent 200 events. Named sessions retain their project transcript subject to storage limits.

Only use trusted local model servers. Prompts, replies, file content and diagnostics can contain sensitive information. The public benchmark replays are separately sanitized.

**Settings → Playback** changes the speed of Eliza and benchmark playback. Enable **Follow** to scroll with the latest events.

## Terminal walkthrough

Inspect a Bash function, add a status message, review the diff and undo it. These are real CLI responses to scripted inputs. Reading pauses were added for playback.

<CliCast />

<a href="./public/media/cli.cast" download>Download the asciicast</a> for `asciinema play cli.cast`.

## Screenshots

![The demo dashboard with three recorded experiments](./public/media/home.png)

![Choosing a session in the project workspace](./public/media/workspace.png)

![Inspecting a template in the Files panel](./public/media/files.png)

![Choosing a recorded benchmark attempt](./public/media/bench.png)
