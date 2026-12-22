# Epic · Make interface components discoverable

A developer should be able to find the existing control, see its states in context and verify a change without a model or customer data. A reviewer should be able to spot duplicated markup, unexplained styles and components whose examples stopped using production code.

## Review a change

1. Run `make storybook`. Open [Inventory](http://127.0.0.1:6006/?path=/story/foundations-design-system--inventory). Search by component, source, story or foundation. Follow a story link to try the control. Use the viewport toolbar to compare desktop and phone layouts.
2. Check [Exceptions](http://127.0.0.1:6006/?path=/story/foundations-design-system--exceptions) for direct controls and local styles. Search for a file name or `raw button`. A listed control can be the implementation of a shared button, an isolated offline control or a candidate for consolidation.
3. Prefer a shared primitive in [components.js](../ui/components.js). Check the [USWDS review](USWDS.md) for selection and disclosure guidance. Use the [app tokens](../ui/tokens.css) for shared values.
4. Add a production story under [stories](../storybook/stories/) and register it in [inventory.js](../storybook/inventory.js). A story may cover several cooperating helpers. Give it a unique export name. The inventory uses the final part of its Storybook ID, such as `task-and-examples`. Name each source as the UI file without its extension followed by the named function, Vue setup owner or page assignment. Register standalone HTML by filename.
5. Use the shared Vue helper directly, or add an isolated sample in [mount-fixture.js](../storybook/fixtures/mount-fixture.js). For whole routes use `page()` with deterministic responses in [data-fixture.js](../storybook/fixtures/data-fixture.js). Include an unavailable, empty or invalid state where it changes the decision. Keep prompts, paths, recordings and provider credentials fictional.
6. If the component opens on demand, exercise its trigger in [check.mjs](../storybook/check.mjs). Run `make design-check` with root dependencies installed and Chrome available. Use `BROWSER_CHANNEL=msedge` to test Edge. The gallery tools have a separate lockfile. After installing them, `npm --prefix storybook run inventory` prints source lines and mappings.

## Twelve sprints

| Sprint | Delivered scope | Where to inspect |
| --- | --- | --- |
| 1 | Searchable component inventory, source census and execution checks | Foundations → Inventory |
| 2 | Shared color, type and spacing variables across app surfaces | Foundations → Tokens and Exceptions |
| 3 | Action and form helpers, labeled selections and validation | Actions, Projects → Task and examples |
| 4 | Named dialogs, cancellation, inline status and secondary disclosures | Actions, Feedback, Content |
| 5 | Page shell, navigation, toolbar, recovery, credits and missing destinations | Screens, Components → Workspace |
| 6 | Report tables, sorting, filters and keyboard access to wide plots | Components → Reports, Screens → Hardware |
| 7 | Provider availability, sampling, harness profiles, project templates and task settings | Components → Models and Workspace |
| 8 | Empty and active workspaces, transcript density, timing, session actions, X-ray and save flows | Screens → Workspace, Components → Workspace |
| 9 | File browsing, source search, preview, export, fork and offline replay | Components → Artifacts |
| 10 | Benchmark setup, history, tool menus, reports, repeated attempts, paired conditions and empty comparisons | Screens and Components → Reports |
| 11 | Launcher, environment choice, Studio, demo and portable viewer | Screens, Components → Artifacts → Portable |
| 12 | CI checks for coverage, accessibility, interaction and visual changes | `npm run design-check` |

## What the checks prove

[The scanner](../storybook/design.mjs) parses first-party JavaScript, HTML and CSS in `ui/`. It recognizes Vue setup and render methods, page functions, named helpers returning common render calls, standalone HTML entry points and direct control creation. It flags browser alert, confirm and prompt calls. Vendor packages stay outside this census. The test server inserts execution markers in memory. Loading a script or drawing an imitation cannot satisfy the check for its registered function. Each registered mapping must resolve to one story and run there. Successful execution proves entry into the function. Review the example and its assertions to check the resulting state.

The generated `storybook/coverage.json` lists source lines, story IDs and results. The checked-in [exception counts](../storybook/exceptions.json) limit remaining direct markup, color literals and typography by file and pattern. When removing a special case, lower the matching count. Use `node storybook/design.mjs --print-exceptions` to inspect the current counts. Explain any necessary increase in review and cover it with a story. The counts include native controls, primitives and chart palettes. They are a SpudCode review mechanism. The row reader and other exported tools run without the app's components, so their controls are isolated offline controls. The row reader's list button is a reviewed exception, covered by `test/reader-browser.cjs`.

Every gallery story gets a narrow browser check. Interactive checks exercise keyboard controls, focus return, invalid examples, table sorting, artifact actions and offline replay. The app audit separately samples 13 installed and six demo routes. The fixtures intercept data access. Use the app journey checks for persistence, live server integration and full workflows.

Seven [visual baselines](../storybook/baselines/) cover the toolbar, warning, disclosure, task editor, provider, file browser and report table at a 390 CSS pixel viewport. Size changes fail. Pixel comparison ignores antialiasing and tolerates up to one percent changed pixels at a 0.2 color threshold. Compare failures in `storybook/visual-diffs/` against the original. For an intentional redesign, from `storybook/` run `npm run build` and `node check.mjs --visual-only --update-visuals`, inspect the changed PNGs and run the full check again.

## Limits

A source scan cannot recognize every dynamically constructed control, class, inline style, anonymous callback or new rendering convention. Add detection and a negative test when introducing another pattern. Custom graphs, a portable DOM renderer and parts of Studio retain local styling. Review keyboard behavior, focus visibility, magnification, high contrast and screen-reader output on actual devices. Automated checks cover selected states and cannot certify USWDS or accessibility conformance.
