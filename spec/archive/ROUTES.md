# SpudCode navigation audit

16 December 2026 · Original audit against `691c2b1`

## Implementation update

All three routing sprints have landed in the working tree. The inventory and reproductions below describe the original behavior. The route definitions now live in `ui/routes.js`. The proposed addresses in sections 1–3 are implemented, with the additional `#/analytics/milestones` report. Direct file and transcript links are read-only when their project is inactive. The active workspace keeps its fast X-ray dialog, whose Open viewer action now carries the source identity. Disk imports remain temporary.

The browser regression scripts are `scripts/routes-check.cjs`, `scripts/session-check.cjs`, `scripts/browser-check.cjs` and `scripts/pages-check.cjs`. Set SPUD_CHECK_CHALLENGERS=1 to exercise the event links against an existing challenger batch. The regular unit tests include parser and milestone cases. See [Coding milestones](MILESTONES.md) for definitions and initial results.

**A link should reopen the conversation I can see.** Today the URL may identify the conversation behind a dialog, a different task in the same conversation, or a viewer with nothing loaded. The biggest improvement is to give every saved transcript one read-only address and send every entry point there.

## What breaks and how to see it

Use a test project called Red Potato with two populated sessions. Start on session 1.

| Action | What the address bar says today | What goes wrong |
|---|---|---|
| Manage sessions and transcripts → View transcript for session 2 | `#/workspace/Red%20Potato/1` | The dialog shows 2. Copying the address or refreshing goes to 1. The dialog's own Copy local link does target 2. |
| Open viewer **inside that transcript** | `#/viewer/session/Red%20Potato/2` | This path works. It reads session 2 without activating it. Use this today for a stable reading link. |
| X-ray for session 2 → Open viewer | `#/viewer` | The viewer receives only a snapshot. Reload loses it. The same button label behaves differently in the two places. |
| Jobs → View session, or Benchmark X-ray → Open viewer | `#/viewer` | Both sources have identities upstream. Both lose them. Two visits can display different recordings at the same address. |
| Pick 2 in the workspace session selector, then press Back | The URL becomes `#/workspace/Red%20Potato/2` via replacement | The browser loses the entry for 1. Back can leave the workspace entirely. The project picker has the same issue. |
| Open a recording, pick an earlier task and select Failures, then copy the link | Original viewer URL | Reload selects the last task and default view. A previously linked event can still be in the URL after moving elsewhere. |
| Select a run on Benchmarks, then refresh | `#/bench` | Selection disappears. A running attempt, the guided Qwen3 14B kiosk example, or the first row can replace it. |
| Analytics → Recordings → filter → Read transcript → Back | Often `#/analytics` on return | The viewer link works. The report and filters disappear. The viewer's Back to Benchmarks button also sends Analytics users to the generic Benchmarks page. |

### Why it happens

1. **Several ways to open the same thing.** `ui/app.js:38–75,130–155,390–400` builds named and temporary hashes. The transcript dialog passes the selected ID to SessionActions. Opening the dialog itself changes no route. Inspector and Jobs pass plain data to `openViewer`, which assigns one module variable and navigates to the viewer root (`ui/app.js:254–269,308–312,326–330`, `ui/bench.js:172`). Even Back to an older bare viewer can show the most recent snapshot.
2. **The live workspace follows the server.** `ui/shell.js:119–139` maps the exact current session hash to the editable workspace. Any other workspace detail opens a read-only snapshot with Continue in workspace (`ui/app.js:223–250`). This protects in-progress work. A workspace link identifies a conversation, but its mode depends on what is active at the time. The installed server shares one active session across tabs (`src/spud/web.js:40,117–136,178–188,222–235`).
3. **Polling doubles as navigation.** The pickers mutate state, then poll. A successful poll calls `history.replaceState` when the hash differs. It cannot distinguish a deliberate switch from canonicalizing a blank start URL. An external switch can also clear a draft and retarget the open tab (`ui/app.js:331–374,420–455`). Replacing history does not emit hashchange, so the shell's component key can lag the URL.
4. **Local component state holds the rest.** The shell keys pages by hash. Leaving and returning reconstructs the page. The viewer keeps task, mode and query in its closure. Changing a tab never updates the address. A missing event silently draws the default view (`ui/viewer.js:4–14,52–56,203–217,240–249`). A naive hash change on every click would remount the viewer and refetch the transcript.
5. **Failures can look like success.** Unknown page IDs fall through to Workspace locally or Home on Pages. Workspace splits out two segments and ignores extras. The viewer validates more strictly, but accepts a numeric conversion for session IDs. A broken bookmark should identify the failed destination.

## Route inventory

Fragments below follow the installed origin `https://spudcode.local/` or the Pages base `https://matthewdeanmartin.github.io/spudcode/`. A loopback installation uses its own origin. All routes use the same Vue shell. Only registered pages appear in primary navigation.

| Current fragment | Availability and what survives reload | Source |
|---|---|---|
| Empty, `#/` | Installed starts at active Workspace. Pages starts at Home. Unknown pages also fall back here. | `ui/shell.js:119–154` |
| `#<64 lowercase hex digits>` | Installed single-use launch credential. Stripped from history before bootstrap. Never include in copied links. | `ui/shell.js:19–28`, `src/spud/browser.js:19–50` |
| `#/home` | Pages landing page only. Its guide, review and source links leave the SPA. | `ui/front.js:8–47` |
| `#/projects` | Project list and creation form. Open/create performs a switch then navigates to Workspace. No selected project or template in URL. | `ui/projects.js:45–88` |
| `#/workspace` | Follow active work. Poll adds the session address when named or temporary work exists. No identity for a blank start. | `ui/app.js:420–455` |
| `#/workspace/<project>/<thread>` | Encoded name and project-local thread number. Live if active, snapshot otherwise. `#/session` is not a public route. | `ui/shell.js:124–135`, `ui/app.js:223–250` |
| `#/workspace/~/<tempId>` | Installed temporary work. Expires when that temporary state is gone. Saving gives it a different identity. | `ui/app.js:38–45`, `src/spud/web.js:117–136` |
| `#/files` | Current project's snapshot. Selected file, open tabs, search and draft are local. Ask/Change/Review passes an in-memory request to Workspace. | `ui/files.js:22–76`, `ui/app.js:435–444` |
| `#/viewer` | Viewer landing page or last in-memory snapshot. Also used for JSON opened directly from disk. No recoverable source ID. | `ui/app.js:56–118`, `ui/bench.js:68–82` |
| `#/viewer/session/<project>/<thread>`, `#/viewer/session/~/<tempId>` | Read-only transcript. No task, event or tab suffix supported for sessions. Temporary form is installed only. | `ui/app.js:61–92` |
| `#/viewer/bench/<id>` | Installed recording lookup. A published ID can resolve to a matched private recording. Pages only has bundled records. | `ui/bench.js:50–67`, `src/spud/web.js:149–160`, `src/spud/archive.js:42–52` |
| `#/viewer/replay/<id>` | Explicit published replay, including on Pages. Rejects non-recorded rows. Omitted detail cannot be reconstructed. | `ui/bench.js:14–27,50–67` |
| Either benchmark viewer path plus `/event/<seq>` | Tool outcomes links to the matching task and timeline event. Sequence is scoped to the recording. | `ui/tool-report.js:93`, `ui/viewer.js:240–249` |
| `#/jobs` | Installed only. List polls, job selection has no route. Open project explicitly switches work. View session reads saved thread events. | `ui/app.js:280–319`, `src/spud/web.js:106–116` |
| `#/bench` | List, run form, recording, comparison and playback share one URL. Dedicated viewer actions do preserve an ID. | `ui/bench.js:85–125,153–183` |
| `#/analytics` | Harness trends by default. Model frontier, Compare runs, Cross-tabs, Challenge scores and ordinary Recordings share the address. | `ui/analytics.js:143–153,480–500,554–580` |
| `#/analytics/bonsai` | Preset for Recordings and Bonsai study. Can remain in the URL after changing data source or report. Reload restores the preset. | `ui/analytics.js:145–148,557–580` |
| `#/analytics/tools`, `#/analytics/shells`, `#/analytics/hunt` | Tool outcomes, Shell benchmarks, Scavenger hunt. Tabs replace history. Hunt requires the dataset on Pages. Filters and chosen metric disappear. | `ui/analytics.js:147–148,447–455,557–567` |
| `#/models`, `#/settings` | Both open Settings → Models. Command tools and Guidance are installed only. Playback and Privacy are shared. Tabs and profile focus have no address. | `ui/shell.js:78–118,134,145–150`, `ui/projects.js:171–242`, `ui/eliza.js` |
| `#/credits`, `#/licenses` | Footer destinations. Individual license dialogs have no address. | `ui/shell.js:56–74,155–158` |

The installed server serves the root and a fixed set of assets. The authenticated POST API, including state, transcript, job-session, benchmark, thread and switch, is separate from browser navigation. Pages supplies a browser adapter and browser-local project storage (`ui/demo.js:4–18,65–108`). Named demo links require that browser's data. A local link grants no access to another machine. Export a reviewed interactive replay for portable sharing. The standalone viewer has no SPA router. HTML report anchors, the intercepted skip-to-task link, static documentation and the numeric slide hashes in `docs/next/deck.js` have independent scopes.

## Proposed work in priority order

### 1. Make every saved conversation reachable

- Keep hash routing and existing good URLs. Use one parser and formatter for workspace, saved conversation, temporary session, private run and public replay. Carry this identity with the data through every dialog and button. Derive both the anchor and Copy link from it. Prefer real links so open-in-new-tab works.
- Make View transcript navigate to `#/viewer/session/<project>/<thread>` on Transcript. Route X-ray to the same identity with `?view=raw` inside the fragment. Keep Continue in workspace explicit. Do the same for archived conversations and preserve existing reopen semantics.
- Give Jobs a `#/jobs/<jobId>` detail link. Open its project/thread transcript from there. Explain that a job currently reads the saved thread, which can grow after the job finishes. A frozen job transcript would require a checkpoint or event range.
- Benchmark X-ray retains the concrete recording ID and evidence type. Keep replay URLs public-only. For new private links prefer the actual private ID so availability of a local match cannot change the target. Preserve legacy published-ID lookup with a visible source label.
- Reserve bare Viewer for landing/import. Label unsaved disk imports as tab-only and offer the existing explicit project import where possible. Never make JSON view silently persist private content. Copy link stays unavailable until there is an identity.

### 2. Make navigation predictable

- Push history after successful user navigation. Replace only initial aliases, post-save temporary identity and non-navigation refinements. Polling refreshes data for a specific identity. A different server identity pauses editing, preserves the draft and offers to view the previous transcript or follow the new workspace.
- Separate the page key, resource key and display options. Retain the mounted viewer while moving between tasks and tabs of one recording. Ignore old asynchronous responses after a navigation. Keep URL construction relative to the current deployment base.
- Use `#/viewer/session/Red%20Potato/2/event/41` for a saved event and `#/viewer/session/Red%20Potato/2?task=17&view=failures` for a task. Use a stable task-start event sequence where available. Event wins on entry. Clear stale event targets on manual navigation. Report missing events explicitly. Preserve the existing benchmark event links.
- Validate exact segment counts, URI decoding, allowed views and positive safe-integer IDs before fetching. Give unknown, unavailable, expired and unauthorized destinations distinct recovery actions. Preserve the intended safe destination across reconnect. Never start a model, switch work or reopen an archive on page load.

### 3. Restore the investigation around the conversation

| Destination | Suggested address |
|---|---|
| Project summary and session index | `#/projects/<project>` |
| File within a saved project | `#/projects/<project>/files/<relative-path>`, encode each segment and resolve against the known project file list |
| Selected benchmark and optional peer | `#/bench/<run>?compare=<peer>` |
| All nine reports | `#/analytics/<trends\|frontier\|compare\|cross-tabs\|scores\|recordings\|tools\|shells\|hunt>` |
| Filtered recording list | `#/analytics/recordings?source=published&app=reader&evidence=public` |
| Settings tabs | `#/settings/<models\|commands\|guidance\|playback\|privacy>` |

Keep old links as aliases. Preserve report source, model, challenge, evidence and sort through Back. Use a same-app history entry for return or a sensible source-specific fallback on direct visits. Keep prompts, raw arguments, free-text searches, host paths, credentials and unsaved edits out of URLs. For inactive project files add a read-only, project-scoped lookup before advertising file links. The current snapshot API reads the active project.

## Verification before shipping

- Run the same two-thread scenario on installed and Pages builds. Check visible title, address bar, copied URL, new tab, reload, Back and Forward. Include archived sessions and names with spaces and Unicode.
- Check active, inactive, temporary, saved, expired and detached sessions. Change projects from a second installed tab while the first holds a draft. Verify no wrong-target submit or silent draft loss.
- Follow Jobs, X-ray, Benchmarks, Analytics and Tool outcomes into the same recording. Check exact task/event, missing event, final code when present and restoration of filters when returning.
- Exercise two distinct file imports. Verify neither can impersonate an older saved link. Check stale snapshot handling, rejected private links on Pages and missing local authorization.
- Exercise malformed encoding, extra segments, unknown reports, subpath hosting and slow responses arriving out of order. Verify observation never issues a mutation. Keep the existing public replay and event checks in `scripts/pages-check.cjs` and the access checks in `scripts/browser-check.cjs`.

**Audit method.** Read the installed and Pages code paths. Compared the five public scripts for shell, app, bench, analytics and viewer served by spudcode.local with the working tree. Exercised routing, transcript selection and session switching in memory with synthetic data and stubbed Vue/browser APIs. No live session access, writes to application data, full browser run or code changes.
