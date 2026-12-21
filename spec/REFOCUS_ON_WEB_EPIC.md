# Refocus SpudCode on the web

**Status** — S72 follow-up to the S58 release checkpoint. S01–S57 have implementation commits. The tables describe the original scope. See the [release record](#s58-release-record) for measured results and limits. The recovery branch [last-version-with-docker-or-cli](https://github.com/matthewdeanmartin/spudcode/tree/last-version-with-docker-or-cli) preserves commit `5686c48`.

## Product decision

A developer describes a job, supplies examples and decides what counts as success. SpudCode validates the bench, gives a small model the public specification, runs its work in the browser, and shows exactly which checks passed. A user can keep the resulting app or document without keeping a model running.

Optimize for models **below 35B** on ordinary or disconnected machines. Keep a local inference endpoint configurable. Use inexpensive hosted models as comparison points. Measure the fraction of useful, fully passing deliverables and the human repair they need. A good average across broken submissions is little consolation to someone who needs a working tool.

**First usable slice** — Take the existing meeting calculator through Bench Studio, fail a deliberately wrong answer, repair it in the browser, and export a static app that works under `/tools/meeting/` with SpudCode stopped. Deliver S01–S03, S07–S11 and the site path of S46 early. Prove this journey before expanding the language list.

## Execution and trust boundaries

| Where | Responsibilities | Limits |
| --- | --- | --- |
| Trusted browser UI | Bench editor, session loop, project files, diff, model picker, trace, export decisions | Separate from generated pages, imported documents and script workers |
| Isolated browser runtimes | Preview, JS probes, transformations, Python, SQL, document processing, tests | Explicit file snapshots, bounded messages, deadlines and termination. Deny outbound requests, ambient credentials, parent access and arbitrary navigation. A worker alone does not enforce isolation. |
| Installed service | Serve local assets, persist projects, broker inference, hold private fixtures, optionally publish reviewed snapshots with Git | Never evaluate generated programs, user test code or package scripts. No model-accessible process launcher. |
| Static web host | Serve a folder of HTML, JS, CSS, data and bundled runtime assets | No Node application, server functions, Python installation, model key or SpudCode API needed |
| Developer infrastructure | Build, test and package SpudCode, automate a real browser in CI | Keep maintainer scripts separate from the retired end-user CLI. Run submissions in browser contexts only. |

Generated JavaScript is still active content. Serve exports on a dedicated origin without company session cookies. Keep an isolated preview boundary in exported runners where needed. Make features that require network or special hosting explicit. Refuse unsupported exports with a reason. A static deployment cannot enforce every preview policy on an arbitrary server.

## Delivery rules

- Each numbered sprint ends in a runnable increment with the acceptance evidence in its row. Attach the commit, commands and results when closing it. Keep the recovery branch unchanged.
- Use production controls, stories and route tests for UI changes. Keep errors visible, one Compact / Show all control for long lists, at most three disclosures per screen, and scrolling by user choice. Test keyboard access, narrow layouts and offline reload.
- Start each new tool with a scripted model fixture. Cover its schema, handler, unavailable modes, trace, cancellation and negative case. Failed edits leave the previous snapshot intact. Expensive features load only when selected.
- Run the affected browser tests and `npm test` for each increment. Use `make design-check` for UI. Rebuild the offline handbook and then Pages for guide or catalog changes. Keep synthetic fixtures in the repo and real user inputs out.
- Record prompt, runtime, grader, fixture, tool menu, preset, workflow and skill versions. Never silently reinterpret an old score. Preserve read access to historical source, recordings and results even when execution is retired.

## Epic A — One browser product

| Sprint | Deliverable and acceptance evidence |
| --- | --- |
| S01 | Generate a migration ledger from project types, templates, benchmark registries, demo fixtures, skills and saved formats. Assign every ID a destination, replacement or historical-only reason. Fail CI on missing entries, duplicates and broken deep links. |
| S02 | Extract the web bootstrap from `bin/spud.js` into a web-only launcher. Keep local HTTPS, configurable inference and project persistence. Verify startup from an ordinary account without Git, Docker or a model installed. |
| S03 | Route new projects, Gallery, Bench Studio and repair through the same browser runtime and session contract. Exercise create, stop, save, reopen and run checks. A missing browser runtime offers installation guidance and never a host fallback. |
| S04 | Replace terminal/TUI entry points, default launch commands, mode selectors, terminal demos and help links. Keep a browser launch shortcut and development scripts. Check installed and public routes on a clean machine. |
| S05 | Remove container images, Docker workers, shell adapters, host jobs for generated programs, image setup, Docker CI and obsolete dependencies. Replace live shell and container campaigns with browser campaigns. Verify legacy API requests cannot start a process. |
| S06 | Add read-only import and browser conversion for old projects. Preserve originals and unsupported files as inert source. Reopen one example per old format, convert compatible logic, and provide a clear read-only explanation for the rest. |

## Epic B — Bench Studio

The developer owns the specification and acceptance checks. A model can propose changes in a separate draft. It cannot improve its score by editing its own grader.

| Sprint | Deliverable and acceptance evidence |
| --- | --- |
| S07 | Add a Bench Studio page with New, Import, Duplicate and Open in project. A saved draft survives reload, bad input and cancelled imports. Projects pin a published version. |
| S08 | Define a versioned JSON manifest plus optional ZIP fixtures. Include stable IDs, plain-English goal, runtime, starter, input/output schemas, public examples, assertions, units, tolerance, timeouts and required checks. Round-trip JSON and ZIP. Reject unsafe paths, oversized expansions, executable hooks and unknown versions. |
| S09 | Build editors for input/output pairs, browser action sequences, tables, document assertions and file fixtures. Show human-readable failures and row-level differences. Import existing applet specs, saved action lists and compatible TOML examples with a conversion report. |
| S10 | Add a separate private evaluation pack. Store it outside editable project files, skills, model messages, public exports and replay payloads. Run each private case against a clean snapshot and compare outside the submission. Show only public evidence to repair attempts. Document that someone who controls the evaluation machine can inspect local data. |
| S11 | Add Validate bench. Run a reference submission and plausible wrong variants. Flag contradictory examples, untested requirements, missing assertions, startup-only checks and wrong variants that still pass. Demonstrate a bad rounding rule caught before model spend. |
| S12 | Publish immutable versions, diff revisions, run against saved artifacts and compare two models. Show required pass count, optional diagnostics, total checks, cost and failures separately. A timeout, provider outage or grader crash stays distinguishable from an incorrect answer. |

### Example of the authoring experience

> Build a meeting cost calculator. The user enters the number of people, the meeting length in minutes and the hourly cost per person in cents. Show the total in cents, rounded to the nearest cent. Round half cents up. If any value is missing or outside the allowed range, show an error.

The author sets ranges and integer types in the form. Studio renders those constraints into the prompt, checks them against examples and previews the exact text the model receives. Six people for 30 minutes at 8,000 cents per hour should cost 24,000 cents. A second example exercises half-cent rounding. This is an illustrative new contract. Preserve the existing meeting task's return convention in its own version.

## Epic C — Offline browser languages

| Sprint | Deliverable and acceptance evidence |
| --- | --- |
| S13 | Unify existing JS functions, forms, single-page and modular HTML/CSS/JS apps under a runtime interface for load, execute, check, reset, dispose and export. Verify Unicode, local module resolution and timeouts. |
| S14 | Add TypeScript functions and modular sites. Run the compiler and type checker in a browser worker with local definitions. Show source locations, distinguish type errors from runtime failures and export emitted JS. Verify a cross-file type error and its fix. |
| S15 | Extend Pyodide with JSON and file adapters, local package manifests and a browser UI wrapper. Cold-start offline and cancel a runaway computation. Export a runnable browser bundle, never a host Python command. |
| S16 | Promote SQLite via the existing sql.js dependency. Add schema, seed tables, queries, transactions and ordered or unordered row assertions. Prove isolation between cases and deterministic reset after failure. |
| S17 | Add Lua as the first optional language pack with a JSON bridge and no OS access. Reuse the pack contract for Ruby and R in separate optional builds. Admit each pack only after offline load, cancellation, memory measurements, correct and wrong fixtures and a static export test. Publish the supported matrix. |
| S18 | Add Markdown and JSON Schema as document targets. Validate links, headings, schema errors and safe previews. Produce small, offline starter bundles with local asset manifests and licenses. |

Use prebuilt library internals where necessary for Python, SQLite and other packs. Defer any separate WebAssembly work until S52. Retire WAT authoring, WABT compilation benches and browser C/C++ compilation. Do not make building WASM part of the user workflow.

## Epic D — Browser tools and optional state

Start with `ui/applets.js`, `ui/modular.js`, `ui/browser-work.js` and the portable session allowlist. Extend the existing `transform`, `interact`, `inspect_ui`, reference lookup and transactional editing tools. Show only the subset useful in the current workflow.

| Sprint | Deliverable and acceptance evidence |
| --- | --- |
| S19 | Offer a `node -e` style JS snippet tool in script-enabled projects. Accept source directly, capture console output and a structured result, and expose controlled project APIs. Test quick computations, timeout and rollback. Explain missing Node modules, subprocesses and host filesystem access. |
| S20 | Add optional stateful handles for a preview, JS worker, Python namespace or SQL database. Default to fresh calls. Support open, use, inspect, reset and close. Scope handles to project, thread, attempt and revision. Log ordered operations and invalidate stale handles after edits, cancellation, reload or a Ralph retry. |
| S21 | Permit a sequence such as load a CSV once, query it twice, preview a change and explicitly save a result. Keep transient state separate from saved files. Re-run final acceptance from clean inputs. A submission that only passes in a warm session fails verification. |
| S22 | Extend JS/TS definitions and references across modules. Add dependency graph, safe rename and extract function. Preview a diff and apply atomically. Test shadowing, conflicting imports, captured variables, invalid syntax and undo. |
| S23 | Add DOM and accessibility-tree snapshots, computed style queries, console errors, overflow and overlap reports, responsive viewport checks and optional screenshots. Keep image transmission opt-in. Reproduce a clipped button and a keyboard-only failure. |
| S24 | Record browser interactions as editable steps with stable selectors and assertion points. Replay click, input, file selection and download against two revisions. Return the first divergent step, with expected and observed values. |
| S25 | Add structured diff, boundary generation, seeded property checks, counterexample reduction, mutation testing and regression comparison. Preserve seeds and minimize one failing sequence. Require author approval before generated checks become acceptance criteria. |

## Epic E — Standard skills, Skills Lite and dynamic guidance

Treat Skills Lite as SpudCode's compact delivery of the existing [micro skills](../docs/agents/skills.md). Keep the [Agent Skills format](https://agentskills.io/specification) as the exchange format.

| Sprint | Deliverable and acceptance evidence |
| --- | --- |
| S26 | Import and export a directory or ZIP with `SKILL.md`, front matter, references and assets. Validate metadata, paths, sizes and collisions. Show origin, scope and version before activation. Script attachments remain inert. |
| S27 | Port `use_skill` to browser sessions. Discover by name and description, load instructions on demand, and fetch referenced material selectively. Add Lite bodies of roughly 30–100 tokens and a visible fallback when a Lite variant is absent. |
| S28 | Generate the operating skill from the final filtered tool schemas, runtime, permissions, workflow phase and model profile. Rebuild after any change. A read-only reviewer sees no write, Git or delegation instructions. Snapshot-test compact and full menus. |
| S29 | Rewrite bundled skills, the operator guide and contributor skills for Studio, JS probes, TypeScript, Python, SQLite, documents, verification and handoff. Remove retired shell, CLI and server-framework advice. Test every named tool against its advertised mode. |
| S30 | Add a skills editor with per-project overrides, preview of the exact model-visible text, size estimate, provenance and reset. Show skill versions in traces. Imported instructions cannot enable capabilities or bypass network and budget settings. |

## Epic F — Exactly five new directed acyclic workflows

Keep Guided, Test First and Investigation where they fit. Keep **one unguided agent loop** with a permission choice for bounded tools or scripts. A DAG describes a finite attempt. Conditional branches terminate or join at a later node. Ralph starts a new attempt with fresh context and the last saved files. Model tool loops remain bounded inside individual nodes.

| Sprint | Method and execution order | Acceptance test |
| --- | --- | --- |
| S31 | Build a graph executor with typed node inputs, immutable evidence, conditional edges, join rules, per-node limits, cancellation and replay. Render the chosen path and skipped nodes. | Reject cycles, missing prerequisites and two writers to the same revision. Replay a stopped run without repeating completed external calls. |
| S32 | **Acceptance test-driven development.** Read the approved examples → run against starter → classify gaps → implement missing behavior → run examples and regressions → report. | An already passing starter skips edits. A partial starter preserves passing cases and fixes the missing behavior. |
| S33 | **Behavior-driven development.** Translate user stories into Given/When/Then scenarios → match approved assertions → implement interactions → replay user journeys → report uncovered scenarios. | A correct calculation behind a broken button fails the journey. Unapproved scenarios remain proposals. |
| S34 | **Design by contract.** Extract preconditions, postconditions and invariants → split into valid and invalid input checks → join → implement → verify boundaries and invariants. | Catch an invalid input that mutates state despite an error message. |
| S35 | **Characterization testing and refactoring.** Record current behavior → separate intended changes from preserved behavior → make a scoped refactor → compare snapshots → apply requested change → run both suites. | Preserve unrelated output and detect an accidental regression in an existing app. |
| S36 | **Cleanroom software engineering.** Freeze the public contract → independently derive an implementation and a usage-based test sample → join frozen artifacts → execute sample → classify failures → certify or decline. | Test author sees no implementation, implementer sees no sampling cases. Private grading stays independent of both. |

## Epic G — Model consultation and small review teams

A model can ask a focused question without acquiring another model's tools or identity. Support both a single tool call and a user-selected review stage on existing workflows. These are capabilities, not additional workflow choices.

| Sprint | Deliverable and acceptance evidence |
| --- | --- |
| S37 | Add opt-in `call_llm` through the existing inference broker. Accept a configured role, question, selected public context references and response limit. Return an answer, model ID, usage, elapsed time and completion status. Test calling the same local model with a fresh context. Never accept an arbitrary endpoint, credentials or a raw system prompt from the caller. |
| S38 | Add **Code review** on a frozen diff. Send the goal, selected files and public check results. Return findings with location, severity, evidence, suggested fix and a reproduction step. Display supported and unsupported claims separately. Demonstrate a caught bug and an incorrect recommendation rejected by a test. |
| S39 | Add a small panel with up to three independent roles such as correctness, test gaps and accessibility. One coordinator deduplicates findings and shows disagreements. Only the parent can edit. Default to sequential requests and the loaded local model. Allow bounded parallelism on capable configured endpoints. Test one unavailable reviewer and a cancelled panel. |
| S40 | Add project-level Off, Ask and Allowed policies, local-only routing, context preview and a shared ledger for calls, time, tokens and spend across roles and retries. Child calls have no tools or recursive delegation. Deny any hosted fallback on a local-only project. Test a late response, missing cost, limit exhaustion, private fixture exclusion and a stale review after edits. |
| S41 | Add review traces and an equal-budget experiment comparing a second repair attempt with review plus repair. Track reproducible findings, rejected suggestions, regressions, cost and perfect outcomes. Keep consultation off in the smallest default menu. |

Example tool request from an enabled parent model

```json
{
  "role": "reviewer",
  "question": "Which edit could make Undo lose the previous value? Give a short reproduction.",
  "context": ["current_diff", "public_failures"],
  "max_output_tokens": 600
}
```

Context references resolve against an allowed snapshot. The user chooses which configured model fills each role. A review is advisory. It cannot mark a bench as passed, change its assertions, publish code or authorize another request.

## Epic H — Migrate examples and write fair prompts

| Sprint | Deliverable and acceptance evidence |
| --- | --- |
| S42 | Reuse the browser versions of Second Date, password generator, text reader, kiosk blog and meeting calculator. Add their interactive front ends and public examples. Support JavaScript and Pyodide logic where the same contract fits. Map terminal arguments, prompts and files to browser inputs with explicit state. |
| S43 | Locate historical aliases in the migration ledger. The current tree names the dating exercise **Second Date**. If no distinct First Date contract exists in history, publish **First Date** as a new single-guess tutorial with a separate ID. Keep Second Date's three valid guesses and exact output rules. Verify both with reference and wrong answers. |
| S44 | Port all remaining supported material, including lottery, Gallery, stock, returns, repairs, 25 original office tasks, 50 office functions, 50 office websites, saved examples, demos and starter projects. Convert SQL reports to SQLite, service behavior to local request/response functions, and file operations to virtual fixtures. Port investigation tasks to read-only project search. Check every S01 entry. |
| S45 | Rewrite every supported public prompt in plain English. Show the job, files to edit, inputs, expected output, state changes, invalid cases, boundaries, formatting, examples and completion rule. Generate signatures and tool instructions from the runtime. Test every public example, verify private checks follow the stated contract, audit truncation on compact menus and version every changed prompt. |

Retire measurements of actual shell behavior, OS process behavior, Docker startup, real server hosting, command dispatch and WAT compilation. Preserve transferable user tasks under a new ID where behavior changes. Historical tables retain the old environment label. Never compare the replacement as the same test.

**Example rewrite for Second Date**

> Write a function that reads a block of text and returns another block of text. The first line gives five weights named a, b, c, d and e. Each later line is a guess with two whole numbers F and C. Both must be zero or greater and their sum must be at most eight.
>
> For a bad guess, output INVALID on its own line. It does not use up a turn. For a valid guess, let x be the natural logarithm of 1 + F and y be the natural logarithm of 1 + C. The score is a×x + b×y + c×x² + d×y² + e×x×y. Print each score with exactly three digits after the decimal point.
>
> After three valid guesses, add a final line containing BEST, a space and the highest score to three decimal places. Ignore later input. If the input ends early, return only the lines you have so far. Do not add greetings or prompts.

Pair this text with the existing public examples, a complete three-guess example and the target-specific function signature. Confirm the wording against the grader before publication.

## Epic I — Portable apps, office work and optional Git

| Sprint | Deliverable and acceptance evidence |
| --- | --- |
| S46 | Extend `ui/artifacts.js` export to create a static SPA folder or ZIP with relative assets, a launch page, local dependencies, licenses and runtime manifest. Verify root and nested paths, refresh, offline startup and full interactions on a plain HTTP server with SpudCode stopped. Run static security lint on generated source before export, show locations, actionable warnings and limits of detection, and test unsafe DOM insertion and accidental external requests. Scan the archive for keys, input data, private checks, session traces, absolute paths and server dependencies. Keep source-project backup separate. |
| S47 | Add optional Git through a trusted adapter to an installed Git client and a user-selected company repository. Show status, diff, included files, branch and destination. Use an isolated managed checkout, a dedicated branch, safe Git configuration and explicit path selection. Never execute repository hooks, external filters, submodules or generated scripts. Verify an unrelated dirty working tree is untouched. |
| S48 | Provide separate user actions for Commit and Push, using existing approved credentials. Allow local commits while disconnected. Require a reviewed snapshot and approved remote. No force push, automatic conflict resolution, arbitrary Git arguments or model-accessible credentials. Test a local bare remote, rejected push, stale branch, absent Git and ZIP fallback. |
| S49 | Add a document project with input tray, example data, transformation preview, before/after diff, check results and downloadable outputs. Build projects 1–4 below. User inputs remain local by default. Require an explicit selection before any content goes to hosted inference. |
| S50 | Build projects 5–7. Add safe DOCX template substitution and fresh document generation. Validate the resulting package, paragraphs and tables. Verify supported formatting and reject unsupported template features before saving. |
| S51 | Build projects 8–10. Add PDF page operations, form filling and text extraction. Use synthetic files. Reopen each output independently and compare content and order. Detect scans without text and explain OCR limitations. |
| S52 | Finish optional offline packs, including approved precompiled WASM dependencies behind JS or Python libraries. Pin versions, hashes and licenses. Test a disconnected clean install, one missing pack, installation from local media, app export, asset size and peak memory. No WAT or C++ compiler. |

### Ten non-coding projects

The user asks for a file or report. The workspace defaults to the inputs, output preview and checks. The model can select bounded transformations. Each project ships with a synthetic example, an independently graded expected result and at least one failing fixture.

| # | Project | Inputs → deliverable | Acceptance evidence |
| --- | --- | --- | --- |
| 1 | Markdown handbook editor | Folder of Markdown → normalized guide and link report | Heading order and relative links work. Fenced code and quoted text stay unchanged. |
| 2 | Spreadsheet reconciliation | Invoice XLSX and payments CSV → matched, missing and duplicate sheets | Preserve leading zeros, account for every row, reconcile integer cents and flag ambiguous matches. |
| 3 | Workbook consolidation | Monthly XLSX files → departmental summary workbook | Match reordered columns by name, retain source row references, detect missing sheets and reconcile totals. |
| 4 | Mailing-list cleanup | CSV or XLSX → cleaned CSV and exception report | Preserve accents, refuse uncertain merges, protect literal formula-like text and report rejected rows. |
| 5 | Word mail merge | DOCX template and contacts → ZIP of personalized letters | Exactly one correctly named letter per accepted row, no unresolved fields, no values from another recipient. |
| 6 | Meeting minutes | Markdown notes and structured action list → DOCX minutes | Preserve decisions and owners, emit one action table, flag missing dates and invent no assignments. |
| 7 | Policy revision report | Two DOCX versions → section-by-section change report | Detect added, moved and removed paragraphs. Cite both section paths and preserve quoted wording. |
| 8 | PDF packet builder | Selected PDF pages and ordering instructions → merged indexed packet | Confirm page order, rotations, page count and index offsets against known page markers. |
| 9 | PDF form assistant | Fillable PDF and a data table → filled forms and exceptions | Reopen and verify field values and checkboxes. Reject unknown fields and flag signed or unsupported forms. |
| 10 | PDF invoice register | Text-based invoice PDFs → XLSX register with source page references | Validate vendor, date, currency and totals. Flag image-only pages and uncertain amounts for review. |

**Format boundaries.** The repo already bundles [SheetJS](https://docs.sheetjs.com/docs/), Papa Parse and fflate. Target cell data and fresh workbooks. Do not promise Excel's calculation engine, macros or lossless round trips. Evaluate [docx](https://docx.js.org/) for generation and [Docxtemplater](https://github.com/open-xml-templating/docxtemplater) for supported replacements. Use [PDF.js](https://mozilla.github.io/pdf.js/) for inspection and [pdf-lib](https://pdf-lib.js.org/) for page and field operations. Arbitrary Word layout editing, scanned-text recognition, genuine PDF redaction and signature preservation are outside this release. Keep originals untouched, bound decompression, disable active content and external references, and fail visibly on unsupported documents.

## Epic J — Five measured rounds after the migration

Treat “opensearch” as **OpenRouter**, the existing inference integration. Use the [previous calibration](../bench/results/cart-tuned.md) to nominate candidates. Recheck exact IDs, availability, tool support and pricing at launch. Historical prices are evidence for selection only.

**Proposed panel** — Liquid LFM3 1.7B, Ministral 3B, Ministral 8B and Qwen3 14B are the primary subjects. Use Qwen4 35B-A3B as a boundary comparison and Mistral 5 Nano and GPT-6 Luna as inexpensive hosted references. Publish unavailable models as unavailable. Record substitutions as new series. Do not infer local performance from hosted throughput.

**Freeze before spending.** Start with a no-charge scripted rehearsal covering every supported runtime, all five DAGs, both tool permissions, state reset, the ten office projects, private grading and export. Run calibration only on separate tasks. Pick the best supported per-model preset with equivalent calibration opportunity. Freeze prompt hashes, checks, tools, reasoning effort, limits, fixtures, grader, roles and order seeds. Store a reproducible campaign manifest and estimate the maximum bill including nested calls and repairs. The authorized campaign cap is $5.00 total, including calibration and reviews. A previous experiment's dollar limit does not establish an ongoing allowance. Stop before an unaffordable request or when usage accounting becomes uncertain.

### Campaign design

Run **five independent repeats of the same matrix**. A round is one complete pass from clean projects, with a distinct recorded shuffle. Keep every round comparable. No mid-campaign prompt tuning or replacing a bad run with a better one.

| Track | Matched conditions per model per round | Submissions |
| --- | --- | ---: |
| Small app | Second Date and Stock Cart, each with Guided and the unguided bounded agent | 4 |
| Methods | Same existing Lot Returns project and requested change under each of the five new DAGs plus unguided with the same tools | 6 |
| Tool state | Same multi-step spreadsheet reconciliation with fresh calls and retained state, same final clean grader | 2 |
| Review | Same seeded repair with a second independent attempt or a reviewer followed by repair. Same initial broken snapshot, total time, token and spending ceilings | 2 |
| **Total** | Per model per round | **14** |

Seven models × 14 submissions × five rounds gives **490 planned submissions**, plus calibration and any nested calls. One submission can include many inference requests. Publish per-arm costs. If the approved budget requires a smaller panel, freeze a reduced matched design before round one and preserve all five repeats. A model that cannot call a required tool gets an explicit incompatibility entry. Report support coverage alongside results.

| Sprint | Deliverable and acceptance evidence |
| --- | --- |
| S53 | **Round 1.** Archive the frozen manifest, anonymous input IDs, run records, replayable public traces, tool availability and a spend reconciliation. Validate saved artifacts offline. |
| S54 | **Round 2.** Repeat from empty stores with the next shuffle. Publish a paired table showing which tasks flipped between perfect and imperfect. |
| S55 | **Round 3.** Repeat and independently regrade all failed and timed-out artifacts without new generation. Preserve original and audited scores and label harness faults. |
| S56 | **Round 4.** Repeat and audit review findings, changed files, tool failures, cache usage and cost per successful repair. Keep judge feedback out of the model's next round. |
| S57 | **Round 5.** Repeat and lock results. Publish CSV, summary, failures, worst traces with synthetic data, and settings by tier. Mark interrupted or incomplete cells explicitly. |

Report **all required checks passed** per attempt and per task across five attempts, alongside checks passed/possible, first-try success, repair success, regressions, human intervention, wall time, model requests, reasoning tokens, retries and reported dollars. Cost per success includes failed attempts and helper calls. When there are zero successes report that directly. Separate provider limits, length cutoffs, deadlines, invalid calls, runtime failures, grader defects and incorrect behavior. Show paired outcomes and sample counts. Five repeats are directional evidence.

### S57 closing increment — Continue after a limit

After the fifth round, add voluntary continuation to interactive tasks. Keep unattended benchmark conditions unchanged. A deadline, token ceiling or spend limit ends the attempt with a checkpoint. Show the files changed, the last verified score and revision (for example **7 of 8 checks passed**), failures, elapsed time and reported usage. If checks are stale or missing, say so and offer an independent rerun. Never manufacture a grade.

Offer **Keep current work** and **Continue** with explicit additional minutes, tokens or dollars where supported. Show cumulative totals and the remaining hard cap before consent. Start exactly once from the saved revision with the original goal and latest public evidence. Keep a linked transcript and respect cancellation, missing billing data and changed files. Test each limit, offline reopening, double clicks and a user declining. Distinguish model/provider errors from timeouts. No automatic spend or changes to S01–S56.

## S58 release record

The [browser project guide](../docs/browser-projects.md) covers the installed workflows. Use Home for local spreadsheet and document work, Bench Studio to author examples, and Projects to choose a method, review policy or Git destination. The recovery branch and historical recordings preserve earlier workflows.

- The release checks cover the installed and demo routes, Storybook, the offline handbook, a clean install with cached packages, browser runtime packs, project restarts, voluntary continuation, Studio round trips and all ten office examples. A mobile-width browser test also exercises project settings, skipping an already passing starter, reviewing a local Git snapshot and running a static calculator at `/tools/meeting/` with requests to other destinations blocked.
- The [five-round report](../bench/results/refocus/README.md) records 110 scheduled submissions and a separate 30-submission rerun of a model that had no route at the original price ceiling. The reduced matrix omitted live comparisons of the five methods and retained tool state. The primary series had 23 perfect results, 52 imperfect grades and 35 ungraded submissions. The separate series had 25 perfect results. Recorded charges plus the maximum reserved for four missing receipts total less than $0.141. The clarification of Second Date's whitespace rules came after the freeze.
- Studio supports declarative checks and tab-local private function examples. It cannot import arbitrary executable graders. The guided methods share the session loop. There is no editor for arbitrary graphs or user interface for resuming an individual graph node. Consultation uses fresh requests to the selected model in sequence. Keep it optional given the repair results.
- The local tools create new outputs from supported cells, paragraphs, form fields and PDF text. They cannot recalculate a workbook, round-trip arbitrary Word formatting or read scanned invoices. Test with copies before relying on business data. Runtime file hashes and a cached installation were checked on the development machine. This does not establish peak RAM requirements for other computers.
- Source review includes lint rules and targeted warnings. It cannot certify an exported app. Git tests use isolated local history and a test remote. Company authentication and repository policies still need validation at the destination.

## Release decision

Ship the browser path when the first usable slice, legacy conversion checks, offline install, security boundary tests, Studio round trips, document fixtures, static export and optional Git fallback all pass. Publish experimental packs separately. Recommend a workflow, tool, skill or reviewer for a tier only when its measured benefit justifies its added time and cost. A reference deployment can succeed even if a particular small model cannot solve the task.

## S59–S72 follow-up

| Sprint | Implemented change |
| --- | --- |
| S59 | Check the running HTTPS launcher and restart the Windows listener with `npm run local:restart`. Exclude retired templates at the picker too. |
| S60 | Align the four history filters and label empty and whitespace-only files in the tree and tabs. |
| S61 | Offer the five guided methods alongside the existing four choices during creation. |
| S62 | Offer simulated browser Bash and optional interpreter snippets in interactive and benchmark tool menus. |
| S63 | Add grouped Projects and Benchmarks navigation, direct links, keyboard controls and a narrow Menu. |
| S64 | Separate Benchmark Studio at `#/studio` from Benchmark Runs and New Benchmark Run. Preserve the earlier Studio link. |
| S65 | Run published Studio versions with selected workflows and fresh browser grading. |
| S66 | Edit public starter files and score function pairs or website interactions. Private function fixtures remain tab-local. |
| S67 | Filter history and recording reports by outcome, artifact and evidence. Use each rubric's denominator for perfect results. |
| S68 | Escalate through ordered configurations and stop at the first perfect result. Hosted queues require approval and a shared budget. |
| S69 | Offer escalating repairs from the strongest graded files and score, with a fresh context and a link to the parent. |
| S70 | Run up to four comparison jobs concurrently. Serialize jobs on the same local endpoint. Cancel an individual attempt or the queue. |
| S71 | Compare recorded attempts and copy settings from fresh runs for review before starting another. |
| S72 | Test browser journeys, simulated model calls, hosted accounting with a test transport, and versioned starter round trips. Rebuild the handbook and Pages. |

Run `npm run test:studio-runs` locally against the scripted loopback provider. It exercises mobile navigation, custom publication, early stopping at 2/2, run filters, rerun settings, a 3/3 interactive game, workflow selection, simulated Bash configuration and an empty entry file. No provider key is required. The installed benchmark endpoint remains disabled in CI. Hosted price tests use synthetic receipts. Completed attempts persist on disk. Active queues stop on server restart.
