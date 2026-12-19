# Liquid LFM3 1.7B on three-file office websites

**7 of 50 graded attempts passed all nine checks (14%).** Across the
[50 tasks](../office/web/sites.js), the model earned 217/450 points
(48.2%), averaging 4.34/9. Three checks cover linked files, labeled
controls and layout. Six check successive interactions in one browser
session. A perfect score covers that journey only.

| Level | Perfect attempts | Mean checks out of 9 | Passing websites |
|---|---:|---:|---|
| 1 · Direct interaction | 3/10 (30%) | 5.2 | desk-counter, policy, privacy |
| 2 · Forms and validation | 3/10 (30%) | 6.4 | badge-form, booking-dates, directory |
| 3 · Lists and editing | 1/10 (10%) | 4.6 | roster |
| 4 · Workflow transitions | 0/10 (0%) | 4.0 | None |
| 5 · Interacting constraints | 0/10 (0%) | 1.5 | None |

The [earlier JavaScript function suite](office-liquid.md) scored 47/50
(94%) on its original six cases and 46/50 (92%) on nine-case replay.
It used 25 different, simpler tasks with two attempts each. This comparison
cannot isolate how much of the difference came from adding the DOM.

## What to improve first

1. **Test a second state before accepting success.** On the final files,
   23/50 passed the four public checks. Only 7 of those 23 passed the full
   journey. A second interaction would have exposed 8 of the 16 misses.
   Give the model a new public interaction and a repair turn with the action,
   expected state and observed state. Keep the private journey hidden.
2. **Recover from a response that saves nothing.** Ten runs ended on
   truncation. Seven used 8,192 output tokens without calling any tool.
   Try a bounded retry asking for just one file in the next call.
   Eighteen other runs exhausted the turn budget, two stalled and 20
   answered. Only six of those 20 answers earned 9/9. One turn-limited
   submission also earned 9/9.
3. **Check the conversation sent after invalid tool JSON.** In both
   interrupted sessions, the model omitted the closing brace in
   `write_file` arguments. The harness rejected the call locally but
   included the malformed arguments in the next request. OpenRouter
   returned HTTP 400. The traces establish the sequence, not the server's
   reason. Test replacing invalid call history with a plain repair message
   while preserving the raw recording and never executing the invalid call.

## Run conditions

OpenRouter `liquid/lfm-3-1.7b`, temperature 0.2, four concurrent workers,
one graded attempt per task, 18 turns, 32 tools and 300 seconds per
session. The [runner](../office/web/run.js) used the `office-dom-v1`
rubric. Median session time was 60 seconds. Recorded cost was about
$0.27 including interruptions. Two interrupted attempts on `filter-orders`
and `reorder` were retained and retried once each. Including those
interruptions gives 7/52 launches (13.5%). Analytics excludes them.
Results describe this run of the hosted model. Local quantized models
and repeat attempts may behave differently.

## Open the submissions

In the installed SpudCode app, choose **Analytics → Passing websites**.
Select **Campaign · Office sites · Liquid 1.7B · PQ79hk** in Data.
Choose **Open website** beside any result. To inspect a failure, switch
Recording detail to **All website attempts** and choose the challenge.
Each row links to the saved artifact and its recording. The original
recordings stay on the machine that ran the benchmark.

## Two failures reproduced in Chromium

Both final submissions passed the public tool check. I reran the
[same grader](../office/web/dom.js) on the saved files and then on
in-memory copies with one targeted change each. The original scores
and files are unchanged.

### Subject character counter · office-subject-limit · 4/9

The task asked for a live counter. The model initialized the text field
to the public example, `Hello`. It calculated 15 remaining on load and
allowed one recalculation on Submit. Typing never updated the result.
All five later checks saw 15, even for an empty field and a 21-character
subject. The latter should have shown −1 in red.

Adding an input listener that recalculated `20 - subjectInput.value.length`
and toggled the existing `over` class brought the copy to **9/9**.
The model missed the event requirement. The public test accepted a static
answer because it only filled the value already on screen. A useful public
test for live fields changes the value twice without reloading and checks
the visible result after each edit.

### Status selector · office-status-light · 5/9

The prompt specified the option values `here`, `busy` and `away`.
The model used `available` for the first value in both HTML and JavaScript.
The first two interactions worked. Selecting `here` timed out on step
three. The grader then stopped and marked the last three steps
“Page unavailable.” In a diagnostic replay that omitted step three,
steps four and five passed and step six timed out on the same value.
Changing just `available` to `here` in both files brought the copy to **9/9**.

The model violated an explicit requirement. The grader made the damage
look broader by counting unrun steps as failures. Check required option
values before clicking, show the expected and actual options, and label
dependent steps as skipped when a journey stops. Continuing blindly could
produce misleading results on a stateful task.
