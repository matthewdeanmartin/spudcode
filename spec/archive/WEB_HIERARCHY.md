# Web navigation proposal · Follow the work

## Implemented navigation

The installed app opens **Projects** for an empty library workspace. The first three tabs are Projects, Workspace and Files. A named session can resume directly. A temporary workspace needs no project. The project name opens its overview and the model lives beside the prompt.

| Destination | Scope |
| --- | --- |
| `#/projects/<name>` | Working files, conversations and saved candidates. Use `?tab=instructions`, `?tab=models` or `?tab=execution` for per-project settings. |
| `#/workspace/<name>/<session>` | Choose a provider and model for this session. Review a staged preference before changing provider. Manage transcripts in a dialog. |
| `#/settings/models` | Configure one provider at a time. Sampling, Harness and Workflows have independent settings routes. |
| `#/bench/new` | Choose a benchmark provider and model independently of the workspace. |
| `#/viewer/candidate/<name>/<id>` | Read the saved recording. Use `?view=artifact` for retained files or `/event/<number>` for a recorded event. |

Saving a recording to an existing project appends a candidate without changing the working tree. Saving to a new project seeds compatible files and starts an empty conversation. The original events stay separate from model context. Browser applets launch independent studio drafts. The [earlier navigation proposal](#proposed-destinations) below records the design discussion.

## Why the current trail feels wrong

Files depends on the selected project. Jobs spans projects. Session
viewer can display either a project conversation or a benchmark recording.
Putting all three beside Projects gives them the same apparent scope.
“All projects › Workspace” then omits the two things that identify the
work, the project and the session. For unsaved work there may be no
parent project at all.

Use ownership to choose a page's address. Use a return link to remember
how someone got there. Use a status label for the execution environment.
These answer three different questions.

## Proposed destinations

| Main destination | Inside it | Reason to visit |
| --- | --- | --- |
| Projects | Project overview, sessions, files, revisions and outputs | Continue building something or start a new project |
| Benchmarks | Challenges, runs, comparisons and analytics reports | Find a configuration that solves this kind of problem |
| Jobs | Running and completed background tasks across projects | Check progress and return to the affected work |

Keep Settings and Help as utilities. Keep direct access to the last
active session from the current project name. Opening the app can still
resume that session. Give temporary work its own visible title and save
state. A user should never need to visit a list just to continue typing.

### Inside a project

Use the project name once as the heading. Keep **Sessions** and **Files**
as siblings. Show the selected conversation title above its messages.
Call the working screen **Workspace** in documentation, and label the
execution mode **Edit only** where users choose capabilities. Use
**Conversation only** for the current Session Project starter.

Show the selected model and where commands run near the composer. For
example, “Qwen · Local model” and “Commands · Docker”. A model provider,
starter language and sandbox can vary independently. Record the actual
settings on each attempt so changing today's selection cannot relabel a
past run. A Browser application template can still run its checks in Docker.

### Inside a benchmark

Start with a concrete question like “Which model handles my invoice CSVs?”
Keep the challenge and its scoring rules visible while comparing runs.
Group comparable attempts by suite version, execution environment, strategy
and budget. Make changing one variable deliberate. Show failures and costs
beside scores. A recording explains one result. Analytics aggregates many.

For the [planned specification workflow](../ROADMAP.md), let the user keep
several model configurations and generate several candidates per model.
Each candidate points to its source run, frozen files, grade and review.
Promoting a candidate creates an editable project with a link back to that
run. Editing it cannot change the original grade. A candidate list belongs
to the benchmark until the user chooses what to keep.

## Example paths to test before changing navigation

| Situation | Location | Optional return action |
| --- | --- | --- |
| Editing a named session | Projects › Calculator › Sessions › Fix rounding | Return to Jobs if opened from a job |
| Inspecting its source | Projects › Calculator › Files › src/main.js | Return to Fix rounding |
| Viewing a run from a filtered comparison | Benchmarks › Kiosk › Run 42 | Return to comparison with filters intact |
| Examining event 17 | Keep the session or run path, select event 17 within the viewer | Back restores the previous selection |
| Typing before saving | Temporary session | Save to project |
| Reading a definition | Help › Glossary | Browser Back |

Only show ancestors with a real destination. Omit the trail when the page
heading and local navigation already identify the location. Never invent
an intermediate page to fill a breadcrumb. Keep viewer, transcript and
X-ray as views of the same evidence. Opening them must leave the active
project and any draft unchanged.

## First design review

Walk through two tasks with the same calculator example used in Help.
First, open a second conversation, find the shared files and return to
the first conversation. Then compare two benchmark recordings and trace
one candidate back to its model, tools and sandbox. Ask at each step which
files the next edit would change. If the answer is unclear, fix the page
scope before adding navigation controls.
