# Run a controlled local experiment

Use this workflow to decide whether changing a tool menu improves results on your hardware. It works with a local model and existing challenges. For your own task use the [manual benchmark protocol](./author-benchmarks.md).

## Pin the conditions

1. Record the release, hardware, model identifier, quantization, context limit and inference server settings. Save the sampling settings and time limit with the results.
2. Open **Benchmarks → New benchmark**. Select the local provider and model here even if you already selected one in Workspace. The two selections are independent.
3. Choose **Meeting calculator** and one project type. First run **File tools and checks**. Repeat with **File tools, checks and Bash**. Alternate the order across trials so a cold model load does not always penalize the same menu.
4. Track completed attempts, timeouts and infrastructure errors. Compare repeated results at a fixed budget. Keep a separate note for warm-up runs.

## Read the evidence

In **Benchmark history**, open a score and inspect the recording. Look for an actual Bash call, its result and the next edit. A tool appearing in the menu does not establish that the model used it. Compare attempts with the same task and runtime in **Analytics → Compare runs**.

If the calculator fails only on a quarter-hour meeting, trace the units through the implementation. For two people at one cent per hour, fifteen minutes costs half a cent in total. Rounding each person's share first loses that cent.

## Continue without changing the evidence

Open the artifact and choose **Continue as project**. Use **Continue session** when a matching checkpoint is available. **Continue from files** uses the retained submission and available context. Keep the original grade and describe the repair separately. [Learn about recovery](./projects.md#keep-a-benchmark-solution).

## Move between local models

For terminal work with an existing Docker setup, use a primary model server and a second compatible endpoint. Replace the example ID with one served by the second endpoint.

```sh
npm run cli -- --endpoint http://127.0.0.1:8080/v1 --fallback backup-model --secondary http://127.0.0.1:8081/v1
```

For a single GPU, swap the loaded model and use `/resume`. Record where the handoff occurred. Treat mixed-model runs as a separate condition. See [terminal commands](./cli.md) and [session exports](./sessions.md).
