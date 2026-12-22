# SpudCode design principles

SpudCode is for someone with an ordinary computer and a small office job that nobody has built a tool for. Often the data is confidential, the computer is locked down and there is no GPU. The person should end up with a result they can check or a tool they can keep.

## Pick the least model that works

| Approach | Use it for | Needs |
| --- | --- | --- |
| No model | Reading, filtering, sorting, totals, reformatting, merging | Any computer with a browser |
| Small model as a reader, under 8B | Labeling, extracting and comparing text one row at a time | CPU laptop with 16 GB, and patience |
| Model as a coder, about 35B or hosted | Building a small browser tool from a description and examples | A large GPU or Mac, or a hosted model and invented data |

Start at the top and move down only when the job requires it. A confidential file never forces a choice between privacy and a good coding model. Build the tool with invented rows and a stronger model, then run the finished tool on the real file with no model at all.

## Keep a small model's job small

- Send one row or passage at a time. Ask for a few short facts in a fixed format.
- Let code do the counting, sorting and scoring. Ask the model to quote its source and have code confirm the quote.
- Save each answer as it arrives. An overnight run must survive a restart.
- Show how long the rest will take, and keep the source text next to every answer.
- Call it an aid to reading. A person makes the decision.

## Keep coding jobs small

Start with a known starter, a concrete outcome and a way to check it. Describe what should happen with sample input, including one awkward case. Finding a line in a large unfamiliar repository is a job for a frontier coding agent.

## Data that works in the browser

Files the user picks are read inside the page.

- CSV, TSV and XLSX through Papa Parse and SheetJS
- SQLite in memory through sql.js. It is a calculation engine for one session, not a server or a shared database.
- Word, PDF, Markdown, text and ZIP through the built-in office tools
- JSON input for JavaScript, TypeScript, Python (Pyodide) and Lua functions

There is no access to folders, network shares, live databases or web services. SpudCode does not move, archive or delete files on the computer. Every tool writes a new copy and leaves the original alone.

## Where things run

Generated code runs in a browser sandbox with no network access. The installed service serves local pages, saves projects and passes requests to the model the user chose. It never executes generated programs. Local models are reached only through `127.0.0.1`. Hosted models are an explicit choice, and a stalled local task never switches to one.

## Decide what earns a place

Ask who has the job, and whether they used the result again. Prefer finishing one real task over another model comparison. When a claim depends on a model, test the workflow on named hardware. Hosted scores cannot show laptop speed or how a compressed local copy behaves.

Give each feature an example people can try with invented data. Label recorded and simulated sessions.

See the [roadmap](spec/ROADMAP.md) for what comes next.
