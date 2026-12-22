# Benchmark visibility and autonomous UI development

These increments follow the [browser project campaign](SPRINTS_BROWSER_BENCHMARKS.md).
They use the same small-model assumption. A user should be able to describe
a calculator, see which models can build it, and produce a working interface
without supplying a mockup.

## Sprint 1 · Establish the inventory

**Delivered.** The installed server reconciles public replays, saved runs,
batch summaries and archive recordings. An archive attempt survives a missing
summary. Recording IDs connect private evidence to a public result. Campaign
names travel with new runs. A read-only mapping identifies the original
Double Potato folders including two PowerShell retries, and the five browser
campaign folders. An absent Git revision stays unknown.

Acceptance checks cover duplicate recordings, failed provider requests,
missing metadata, new challenge IDs and local models. The original Double
Potato campaign has 308 attempts over 14 tasks. The browser campaign has
520 over 13 combinations of task and target. Model counts represent observed
runs. Candidates rejected before an attempt began do not contribute.

## Sprint 2 · Choose the evidence before drawing a chart

**Delivered.** Analytics opens on a catalog of datasets and coverage.
A direct report link can supply its own selection. Reports share the chosen
data, condition and attempt policy. The page drops unrelated report filters
from URLs. Inspect individual attempts for the underlying evidence. CSV
exports use the dataset after condition and attempt selection, before the
current chart's filters.

The browser checks exercise the published demo, route history and recorded
sessions. A new benchmark can be assigned a campaign in the installed UI.

## Sprint 3 · Compare without hiding gaps

**Delivered.** Trends starts with every model. Large datasets first show a
row per challenge with the observations used, conditions and changes.
Choose a challenge for a chart and table. Matching is optional. Model frontier
pools conditions by default and can plot model means or individual attempts.
Combined frontier ranks complete suites by coverage, keeps incomplete rows
visible and permits exploration across builds. Mixed grading versions get a
warning. Harness gains continues to require a common grading version.

Tool outcomes, milestones and timing use the selected recording identities.
Application evidence includes browser applets. A successful example and a
successful layout inspection have their own milestones. Neither is a passing
model-written test. The server derives the earliest matching save from the
recorded file fingerprint when possible.

## Sprint 4 · Give a small model a way to see its work

**Delivered for Meeting form.** The selected coding model writes the HTML,
CSS and JS from the brief. The browser supplies the binding between form
submission and the calculator. No user-authored interface is required.

| Experiment | What the model receives |
| --- | --- |
| File tools and checks | Existing form contract and public examples |
| Layout inspection | File progress hints and an inspect_ui tool that submits the public example at 375 and 900 CSS pixels |
| Layout inspection with screenshots | The same evidence plus two isolated form screenshots in the next model request |
| Optional reviewer in the editor | One text critique of the inspection report from a second selected model |

The inspector reports control labels, names, dimensions, visibility, missing
elements, overflow, potential obstruction and the public result. It uses the
same sanitized renderer as the interactive preview. The original nine private
cases are graded separately. They never populate model screenshots.
Unsupported command requests get alternatives based on the current tool menu.

**Verification.** Run `npm run test:applets` with Chrome or Edge. A scripted
model writes the three files, inspects both views, receives two images, then
passes the private cases. A broken fixture exercises missing controls and
narrow viewport overflow. No paid model is required.

**Evaluation.** Repeat the same model, time budget and task across the three
benchmark menus. Give each comparison a campaign name. Compare functional
grade, whether inspection was actually called, follow-up edits, elapsed time
and cost. Review the rendered results for clarity. Layout diagnostics cannot
establish design quality. The [first campaign](../../bench/results/applet-trials.md)
predates the new feedback and provides no estimate of its effect.
